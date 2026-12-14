import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { checkSuppression, getOwnedAccount, providerForAccount } from "@/lib/email/accounts";
import { ProviderError } from "@/lib/email/providers/types";
import { sendEmailSchema } from "@/lib/validation/schemas";
import { normalizeEmail } from "@/lib/validation/recipients";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";

/** Send one email after explicit user confirmation in the UI. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = sendEmailSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      throw new ApiError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "请检查输入内容");
    const input = parsed.data;
    const recipient = normalizeEmail(input.recipientEmail);
    const admin = supabaseAdmin();
    // Independent lookups run in parallel: suppression, idempotency, account.
    const [suppressed, { data: existing }, account] = await Promise.all([
      checkSuppression([recipient]),
      admin
        .from("email_messages").select("*")
        .eq("user_id", user.id).eq("idempotency_key", input.idempotencyKey).maybeSingle(),
      getOwnedAccount(user.id, input.emailAccountId),
    ]);
    if (suppressed.has(recipient))
      throw new ApiError(400, "RECIPIENT_SUPPRESSED", "该收件人在拒绝联系名单中，不能发送");
    // Idempotency: a repeated submit with the same key returns the first result.
    if (existing) return ok({ status: existing.status, messageId: existing.id, deduplicated: true });

    const { data: record, error: insertError } = await admin.from("email_messages").insert({
      user_id: user.id, email_account_id: account.id, recipient_email: recipient,
      subject: input.subject, sending_type: input.source, status: "PROCESSING",
      idempotency_key: input.idempotencyKey,
    }).select("*").single();
    if (insertError || !record) {
      // Concurrent duplicate submit lost the unique-key race: return the
      // winner instead of a 500, and never send twice.
      if (insertError?.code === "23505") {
        const { data: winner } = await admin.from("email_messages").select("*")
          .eq("user_id", user.id).eq("idempotency_key", input.idempotencyKey).maybeSingle();
        if (winner) return ok({ status: winner.status, messageId: winner.id, deduplicated: true });
      }
      throw new ApiError(500, "CREATE_FAILED", "创建发送记录失败");
    }

    try {
      const provider = await providerForAccount(account);
      const result = await provider.sendEmail({
        fromEmail: account.email_address, toEmail: recipient,
        subject: input.subject, body: input.body, idempotencyKey: input.idempotencyKey,
      });
      await admin.from("email_messages").update({
        status: "ACCEPTED", provider_message_id: result.providerMessageId,
        sent_at: new Date().toISOString(),
      }).eq("id", record.id);
      return ok({ status: "ACCEPTED", messageId: record.id, providerMessageId: result.providerMessageId });
    } catch (err) {
      const isProvider = err instanceof ProviderError;
      const status = isProvider && err.unknownOutcome ? "UNKNOWN" : "FAILED";
      await admin.from("email_messages").update({
        status,
        error_code: isProvider ? err.code : "SEND_FAILED",
        error_message: isProvider ? err.message : "发送失败",
      }).eq("id", record.id);
      if (isProvider && err.code === "OAUTH_REAUTH_REQUIRED") {
        await admin.from("email_accounts").update({ connection_status: "REAUTH_REQUIRED" }).eq("id", account.id);
      }
      throw new ApiError(status === "UNKNOWN" ? 502 : 400, isProvider ? err.code : "SEND_FAILED",
        isProvider ? err.message : "发送失败，请稍后重试");
    }
  } catch (error) {
    return fail(error);
  }
}
