import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { checkRateLimit } from "@/lib/rate-limit";
import { providerForAccount, type EmailAccountRow } from "@/lib/email/accounts";
import { buildInviteEmail } from "@/lib/email/invite-template";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { env } from "@/lib/utils/env";

export const runtime = "nodejs";

const schema = z.object({ userId: z.string().uuid() });

/**
 * Resend the invite email to a still-INVITED user. Admin-only, audited,
 * rate-limited; ACTIVE/DISABLED accounts cannot be re-invited.
 *
 * Supabase's inviteUserByEmail returns 422 email_exists when the auth user
 * already exists (the normal case for a resend), so on that error we fall
 * back to generateLink + sending the fresh link from the admin's own
 * connected mailbox. We email our own /auth/confirm link carrying the
 * hashed_token instead of Supabase's action_link: mailbox link scanners
 * prefetch action links and burn the one-time token before the invitee
 * clicks, while the confirm page only verifies on an explicit button
 * click. The link only ever appears in the email body: never in logs,
 * audit metadata, or the API response.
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

    const redirectTo = `${env.appUrl()}/auth/callback`;
    const { error: inviteError } = await admin.auth.admin.inviteUserByEmail(target.email, {
      redirectTo,
    });
    if (!inviteError) {
      await writeAudit(adminUser.id, "USER_INVITE_RESENT", "profile", target.id, {
        method: "supabase_invite",
      });
      return ok({ id: target.id, email: target.email, status: target.status });
    }
    if (inviteError.code !== "email_exists")
      throw new ApiError(400, "INVITE_FAILED", "邀请重发失败，请检查邮箱或认证服务配置");

    // email_exists: the auth user is already there, so generate a fresh
    // invite link and deliver it from the admin's connected mailbox.
    const { data: accounts } = await admin
      .from("email_accounts").select("*")
      .eq("user_id", adminUser.id).eq("connection_status", "CONNECTED")
      .order("is_default", { ascending: false }).order("created_at", { ascending: true });
    const account = (accounts?.[0] ?? null) as EmailAccountRow | null;
    if (!account)
      throw new ApiError(400, "NO_SENDER_MAILBOX",
        "重发邀请需要用您自己的邮箱发送，请先在「连接邮箱」中连接一个可用发件邮箱");

    const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: target.email,
      options: { redirectTo },
    });
    const hashedToken = linkData?.properties?.hashed_token;
    const actionLink = linkData?.properties?.action_link;
    const inviteLink = hashedToken
      ? `${env.appUrl()}/auth/confirm?token_hash=${encodeURIComponent(hashedToken)}&type=magiclink`
      : actionLink;
    if (linkError || !inviteLink)
      throw new ApiError(400, "INVITE_LINK_FAILED", "邀请链接生成失败，请稍后再试或联系管理员");

    try {
      const provider = await providerForAccount(account);
      const invite = buildInviteEmail(inviteLink, env.appUrl());
      await provider.sendEmail({
        fromEmail: account.email_address,
        toEmail: target.email,
        subject: invite.subject,
        body: invite.text,
        html: invite.html,
        idempotencyKey: crypto.randomUUID(),
      });
    } catch {
      throw new ApiError(400, "INVITE_SEND_FAILED",
        "邀请邮件发送失败，请检查发件邮箱授权状态后重试");
    }

    await writeAudit(adminUser.id, "USER_INVITE_RESENT", "profile", target.id, {
      method: "admin_mailbox_generate_link",
    });
    return ok({ id: target.id, email: target.email, status: target.status });
  } catch (error) {
    return fail(error);
  }
}
