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
 * Admin fallback: generate a copyable invite link for a still-INVITED user
 * when invite email delivery is blocked (e.g. mailbox filtering). The admin
 * can hand the link to the colleague through another channel.
 *
 * Security: admin-only, INVITED-only, rate-limited and audited. The link is
 * returned once in this response to the authenticated admin only; it is
 * never written to logs or audit metadata. We hand out our own
 * /auth/confirm link carrying the hashed_token (same as resend-invite) so
 * link scanners cannot burn the one-time token before the invitee clicks.
 */
export async function POST(request: Request) {
  try {
    const adminUser = await requireAdmin();
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "请检查输入内容");
    if (!checkRateLimit(`invite-link:${adminUser.id}:${parsed.data.userId}`, 5, 60 * 60 * 1000))
      throw new ApiError(429, "RATE_LIMITED", "生成邀请链接过于频繁，请稍后再试");

    const admin = supabaseAdmin();
    const { data: target, error } = await admin
      .from("profiles").select("id,email,status").eq("id", parsed.data.userId).single();
    if (error || !target) throw new ApiError(404, "USER_NOT_FOUND", "用户不存在");
    if (target.status !== "INVITED")
      throw new ApiError(400, "NOT_INVITED", "只有已邀请待激活的账号才能生成邀请链接");

    const redirectTo = `${env.appUrl()}/auth/callback`;
    const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: target.email,
      options: { redirectTo },
    });
    const hashedToken = linkData?.properties?.hashed_token;
    const inviteLink = hashedToken
      ? `${env.appUrl()}/auth/confirm?token_hash=${encodeURIComponent(hashedToken)}&type=magiclink`
      : null;
    if (linkError || !inviteLink)
      throw new ApiError(400, "INVITE_LINK_FAILED", "邀请链接生成失败，请稍后再试或联系管理员");

    await writeAudit(adminUser.id, "USER_INVITE_LINK_GENERATED", "profile", target.id, {
      method: "admin_copy_link",
    });
    return ok({ id: target.id, email: target.email, inviteLink });
  } catch (error) {
    return fail(error);
  }
}
