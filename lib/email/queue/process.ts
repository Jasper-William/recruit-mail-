import { supabaseAdmin } from "@/lib/db/supabase";
import { getOwnedAccount, providerForAccount } from "@/lib/email/accounts";
import { ProviderError } from "@/lib/email/providers/types";

/**
 * PostgreSQL queue worker, invoked by Vercel Cron / internal endpoint.
 * Claims recipients atomically via claim_email_recipients() (SKIP LOCKED),
 * sends each recipient as an independent email, and records ACCEPTED /
 * FAILED / UNKNOWN distinctly. UNKNOWN is never auto-resent.
 * This module must never import the DeepSeek client (bulk/AI isolation).
 */
const MAX_ATTEMPTS = 3;

interface ClaimedRecipient {
  id: string; campaign_id: string; recipient_email: string;
  idempotency_key: string; attempt_count: number;
}

export async function processQueueBatch(batchSize = 20): Promise<{ claimed: number; accepted: number; failed: number; unknown: number }> {
  const admin = supabaseAdmin();
  const { data: claimed, error } = await admin.rpc("claim_email_recipients", { batch_size: batchSize });
  if (error) throw error;
  const recipients = (claimed ?? []) as ClaimedRecipient[];
  let accepted = 0, failed = 0, unknown = 0;

  for (const recipient of recipients) {
    const { data: campaign } = await admin
      .from("email_campaigns").select("*").eq("id", recipient.campaign_id).single();
    if (!campaign) continue;
    try {
      const account = await getOwnedAccount(campaign.user_id, campaign.sender_account_id);
      const provider = await providerForAccount(account);
      const result = await provider.sendEmail({
        fromEmail: account.email_address,
        toEmail: recipient.recipient_email,
        subject: campaign.subject,
        body: campaign.body,
        idempotencyKey: recipient.idempotency_key,
      });
      await admin.from("email_recipients").update({
        status: "ACCEPTED", provider_message_id: result.providerMessageId,
        accepted_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      }).eq("id", recipient.id).eq("status", "PROCESSING");
      await admin.from("email_messages").insert({
        user_id: campaign.user_id, email_account_id: account.id,
        campaign_id: campaign.id, recipient_id: recipient.id,
        recipient_email: recipient.recipient_email, subject: campaign.subject,
        sending_type: "BULK", status: "ACCEPTED",
        provider_message_id: result.providerMessageId, sent_at: new Date().toISOString(),
      });
      accepted++;
    } catch (err) {
      const isProvider = err instanceof ProviderError;
      const unknownOutcome = isProvider && err.unknownOutcome;
      const retryable = isProvider && err.retryable && recipient.attempt_count + 1 < MAX_ATTEMPTS;
      const status = unknownOutcome ? "UNKNOWN" : retryable ? "QUEUED" : "FAILED";
      await admin.from("email_recipients").update({
        status,
        attempt_count: recipient.attempt_count + 1,
        last_error_code: isProvider ? err.code : "SEND_FAILED",
        last_error_message: isProvider ? err.message : "发送失败",
        updated_at: new Date().toISOString(),
      }).eq("id", recipient.id).eq("status", "PROCESSING");
      if (status === "UNKNOWN") unknown++; else if (status === "FAILED") failed++;
    }
    await refreshCampaign(campaign.id);
  }
  return { claimed: recipients.length, accepted, failed, unknown };
}

export async function refreshCampaign(campaignId: string) {
  const admin = supabaseAdmin();
  const { data: rows } = await admin
    .from("email_recipients").select("status").eq("campaign_id", campaignId);
  if (!rows) return;
  const count = (s: string) => rows.filter((r: { status: string }) => r.status === s).length;
  const pending = count("PENDING") + count("QUEUED") + count("PROCESSING");
  const accepted = count("ACCEPTED");
  const failedCount = count("FAILED") + count("UNKNOWN");
  const cancelled = count("CANCELLED");
  const { data: campaign } = await admin.from("email_campaigns").select("status").eq("id", campaignId).single();
  let status = campaign?.status ?? "PROCESSING";
  if (pending === 0 && status !== "DRAFT" && status !== "CANCELLED") {
    status = cancelled > 0 && accepted === 0 ? "CANCELLED"
      : failedCount > 0 && accepted > 0 ? "PARTIALLY_FAILED"
      : failedCount > 0 ? "FAILED" : "COMPLETED";
  } else if (pending > 0 && (status === "QUEUED" || status === "CANCEL_REQUESTED")) {
    status = "PROCESSING";
  }
  await admin.from("email_campaigns").update({
    status, queued_count: count("QUEUED") + count("PENDING"),
    accepted_count: accepted, failed_count: failedCount, cancelled_count: cancelled,
    completed_at: pending === 0 ? new Date().toISOString() : null,
  }).eq("id", campaignId);
}
