import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { checkRateLimit } from "@/lib/rate-limit";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { env } from "@/lib/utils/env";

export const runtime = "nodejs";

const schema = z.object({ userId: z.string().uuid() });

/**
 * Resend the invite email to a still-INVITED user. Supabase re-sends the
 * invite (new link) when inviteUserByEmail is called again for an
 * unconfirmed user. Admin-only, audited, rate-limited; ACTIVE/DISABLED
 * accounts cannot be re-invited.
 */
export async function POST(request: Request) {
  try {
    const adminUser = await requireAdmin();
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "请检查输入内容");
    if (!checkRateLimit(`resend-invite:${adminUser.id}:${parsed.data.userId}`, 5, 60 * 60 * 1000))
      throw new ApiError(429, "RATE_LIMITED", "重发邀请过于频繁，请稍后再试");

    const admin = supabaseAdmin();
    const { data: target, error } = await admin
      .from("profiles").select("id,email,status").eq("id", parsed.data.userId).single();
    if (error || !target) throw new ApiError(404, "USER_NOT_FOUND", "用户不存在");
    if (target.status !== "INVITED")
      throw new ApiError(400, "NOT_INVITED", "只有已邀请待激活的账号才能重发邀请");

    const { error: inviteError } = await admin.auth.admin.inviteUserByEmail(target.email, {
      redirectTo: `${env.appUrl()}/auth/callback`,
    });
    if (inviteError)
      throw new ApiError(400, "INVITE_FAILED", "邀请重发失败，请检查邮箱或认证服务配置");

    await writeAudit(adminUser.id, "USER_INVITE_RESENT", "profile", target.id, {});
    return ok({ id: target.id, email: target.email, status: target.status });
  } catch (error) {
    return fail(error);
  }
}
