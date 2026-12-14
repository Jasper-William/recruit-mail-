import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { checkRateLimit } from "@/lib/rate-limit";
import { parseRecipients } from "@/lib/validation/recipients";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { env } from "@/lib/utils/env";

export const runtime = "nodejs";

const schema = z.object({
  emails: z.string().min(1).max(20000),
  role: z.enum(["ADMIN", "USER"]).default("USER"),
});

interface InviteResult {
  email: string;
  status: "invited" | "exists" | "failed";
  message?: string;
}

/**
 * Bulk invite: many emails in one request, each invited independently via
 * Supabase Auth (same path as single invite). Per-email results are
 * returned so one bad address never blocks the rest. Invite links are
 * never returned or logged here.
 */
export async function POST(request: Request) {
  try {
    const adminUser = await requireAdmin();
    if (!checkRateLimit(`bulk-invite:${adminUser.id}`, 10, 60 * 60 * 1000))
      throw new ApiError(429, "RATE_LIMITED", "批量邀请过于频繁，请稍后再试");
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      throw new ApiError(400, "VALIDATION_ERROR", "请粘贴要邀请的邮箱");
    const result = parseRecipients(parsed.data.emails);
    if (result.valid.length === 0)
      throw new ApiError(400, "NO_VALID_EMAILS", "没有识别到有效邮箱");
    if (result.valid.length > 50)
      throw new ApiError(400, "TOO_MANY", "单次批量邀请最多 50 个邮箱");

    const admin = supabaseAdmin();
    const { data: existing } = await admin
      .from("profiles")
      .select("email")
      .in("email", result.valid);
    const existingEmails = new Set((existing ?? []).map((p) => p.email));

    const results: InviteResult[] = [];
    for (const email of result.valid) {
      if (existingEmails.has(email)) {
        results.push({ email, status: "exists", message: "该邮箱已存在账号" });
        continue;
      }
      const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
        redirectTo: `${env.appUrl()}/auth/callback`,
      });
      if (error || !data.user) {
        results.push({ email, status: "failed", message: "邀请发送失败" });
        continue;
      }
      const { error: profileError } = await admin.from("profiles").insert({
        id: data.user.id,
        email,
        role: parsed.data.role,
        status: "INVITED",
      });
      if (profileError) {
        results.push({ email, status: "failed", message: "创建用户资料失败" });
        continue;
      }
      await writeAudit(adminUser.id, "USER_CREATED", "profile", data.user.id, {
        role: parsed.data.role,
        method: "bulk_invite",
      });
      results.push({ email, status: "invited" });
    }

    const invited = results.filter((r) => r.status === "invited").length;
    await writeAudit(adminUser.id, "USERS_BULK_INVITED", "profile", undefined, {
      invited,
      exists: results.filter((r) => r.status === "exists").length,
      failed: results.filter((r) => r.status === "failed").length,
      invalid: result.invalid.length,
      duplicates: result.duplicates.length,
    });
    return ok(
      {
        results,
        invited,
        invalidCount: result.invalid.length,
        duplicateCount: result.duplicates.length,
      },
      201,
    );
  } catch (error) {
    return fail(error);
  }
}
