import { randomUUID } from "node:crypto";
import { supabaseAdmin } from "@/lib/db/supabase";
import { getOwnedAccount, providerForAccount } from "@/lib/email/accounts";
import { ProviderError } from "@/lib/email/providers/types";
import { nextAttemptAt } from "./backoff";

/**
 * PostgreSQL queue worker, invoked after campaign start and by Vercel Cron /
 * the internal endpoint. Claims recipients atomically with a lease via
 * claim_email_recipients() (SKIP LOCKED, migration 0002), sends each
 * recipient as an independent email, and records ACCEPTED / FAILED /
 * UNKNOWN / CANCELLED in both email_recipients and email_messages history.
 * Expired leases recover as UNKNOWN and are never auto-resent. ACCEPTED
 * rows are never claimed again. This module must never import the AI client.
 */
const MAX_ATTEMPTS = 3;
const LEASE_SECONDS = 300;

interface ClaimedRecipient {
  id: string; campaign_id: string; recipient_email: string;
  idempotency_key: string; attempt_count: number;
}

interface CampaignRow {
  id: string; user_id: string; sender_account_id: string;
  subject: string; body: string; status: string;
}

/** Upsert the single history row for a bulk recipient (P0-05). */
export async function recordRecipientHistory(
  campaign: Pick<CampaignRow, "id" | "user_id" | "sender_account_id" | "subject">,
  recipient: { id: string; recipient_email: string },
  outcome: {
    status: "ACCEPTED" | "FAILED" | "UNKNOWN" | "CANCELLED";
    providerMessageId?: string | null;
    errorCode?: string | null;
    errorMessage?: string | null;
  },
) {
  const { error } = await supabaseAdmin().from("email_messages").upsert(
    {
      user_id: campaign.user_id,
      email_account_id: campaign.sender_account_id,
      campaign_id: campaign.id,
      recipient_id: recipient.id,
      recipient_email: recipient.recipient_email,
      subject: campaign.subject,
      sending_type: "BULK",
      status: outcome.status,
      provider_message_id: outcome.providerMessageId ?? null,
      error_code: outcome.errorCode ?? null,
      error_message: outcome.errorMessage ?? null,
      sent_at: outcome.status === "ACCEPTED" ? new Date().toISOString() : null,
    },
    { onConflict: "recipient_id" },
  );
  if (error) console.error("history_write_failed", outcome.status);
}

export async function processQueueBatch(batchSize = 20): Promise<{ claimed: number; accepted: number; failed: number; unknown: number }> {
  const admin = supabaseAdmin();
  const workerId = `worker-${randomUUID()}`;
  const { data: claimed, error } = await admin.rpc("claim_email_recipients", {
    batch_size: batchSize,
    worker_id: workerId,
    lease_seconds: LEASE_SECONDS,
  });
  if (error) throw error;
  const recipients = (claimed ?? []) as ClaimedRecipient[];
  let accepted = 0, failed = 0, unknown = 0;
  const touchedCampaigns = new Set<string>();

  for (const recipient of recipients) {
    const { data: campaign } = await admin
      .from("email_campaigns").select("*").eq("id", recipient.campaign_id).single();
    if (!campaign) continue;
    const row = campaign as CampaignRow;
    touchedCampaigns.add(row.id);
    try {
      const account = await getOwnedAccount(row.user_id, row.sender_account_id);
      const provider = await providerForAccount(account);
      const result = await provider.sendEmail({
        fromEmail: account.email_address,
        toEmail: recipient.recipient_email,
        subject: row.subject,
        body: row.body,
        idempotencyKey: recipient.idempotency_key,
      });
      // Fencing: only the lease owner may finalize the row.
      const { data: finalized } = await admin.from("email_recipients").update({
        status: "ACCEPTED", provider_message_id: result.providerMessageId,
        accepted_at: new Date().toISOString(), updated_at: new Date().toISOString(),
        lease_expires_at: null, locked_by: null, next_attempt_at: null,
      }).eq("id", recipient.id).eq("status", "PROCESSING").eq("locked_by", workerId).select("id");
      if (finalized && finalized.length > 0) {
        await recordRecipientHistory(row, recipient, {
          status: "ACCEPTED", providerMessageId: result.providerMessageId,
        });
        accepted++;
      } else {
        console.error("queue_lease_lost_after_send", recipient.id);
      }
    } catch (err) {
      const isProvider = err instanceof ProviderError;
      const attempt = recipient.attempt_count + 1;
      const unknownOutcome = isProvider && err.unknownOutcome;
      const retryable = isProvider && err.retryable && attempt < MAX_ATTEMPTS;
      const status = unknownOutcome ? "UNKNOWN" : retryable ? "QUEUED" : "FAILED";
      const errorCode = isProvider ? err.code : "SEND_FAILED";
      const errorMessage = isProvider ? err.message : "发送失败";
      const { data: finalized } = await admin.from("email_recipients").update({
        status,
        attempt_count: attempt,
        last_error_code: errorCode,
        last_error_message: errorMessage,
        next_attempt_at: status === "QUEUED" ? nextAttemptAt(attempt, errorCode) : null,
        lease_expires_at: null, locked_by: null,
        updated_at: new Date().toISOString(),
      }).eq("id", recipient.id).eq("status", "PROCESSING").eq("locked_by", workerId).select("id");
      if (finalized && finalized.length > 0 && status !== "QUEUED") {
        await recordRecipientHistory(row, recipient, {
          status, errorCode, errorMessage,
        });
      }
      if (status === "UNKNOWN") unknown++; else if (status === "FAILED") failed++;
    }
  }
  // Refresh campaign aggregates once per campaign per batch, not per
  // recipient (avoids O(recipients^2) recounts on large campaigns).
  for (const campaignId of touchedCampaigns) await refreshCampaign(campaignId);
  return { claimed: recipients.length, accepted, failed, unknown };
}

/**
 * Drain due queue rows within a time budget (serverless-safe). Rows waiting
 * on backoff (next_attempt_at in the future) are left for cron/next start.
 */
export async function drainQueue(budgetMs = 50_000, batchSize = 20) {
  const deadline = Date.now() + budgetMs;
  const total = { claimed: 0, accepted: 0, failed: 0, unknown: 0, batches: 0 };
  while (Date.now() < deadline) {
    const result = await processQueueBatch(batchSize);
    total.claimed += result.claimed;
    total.accepted += result.accepted;
    total.failed += result.failed;
    total.unknown += result.unknown;
    total.batches++;
    if (result.claimed === 0) break;
  }
  return total;
}

/**
 * Drain with visible failure logging. Only the error code/name is logged,
 * never recipient addresses, bodies, or credentials. Returns null on
 * failure so callers can still respond with current campaign state; the
 * next start/GET/cron drain retries due rows.
 */
export async function drainQueueSafely(budgetMs = 25_000, batchSize = 20) {
  try {
    return await drainQueue(budgetMs, batchSize);
  } catch (err) {
    const code = (err as { code?: string })?.code ?? (err as Error)?.name ?? "UNKNOWN";
    console.error("queue_drain_failed", code);
    return null;
  }
}

export async function refreshCampaign(campaignId: string) {
  const admin = supabaseAdmin();
  // Head-count queries per status: no recipient rows transferred.
  const statuses = ["PENDING", "QUEUED", "PROCESSING", "ACCEPTED", "FAILED", "UNKNOWN", "CANCELLED"];
  const counts = await Promise.all(statuses.map(async (s) => {
    const { count } = await admin.from("email_recipients")
      .select("id", { count: "exact", head: true })
      .eq("campaign_id", campaignId).eq("status", s);
    return [s, count ?? 0] as const;
  }));
  const byStatus = new Map(counts);
  const count = (s: string) => byStatus.get(s) ?? 0;
  const pending = count("PENDING") + count("QUEUED") + count("PROCESSING");
  const accepted = count("ACCEPTED");
  const failedCount = count("FAILED") + count("UNKNOWN");
  const cancelled = count("CANCELLED");
  const { data: campaign } = await admin.from("email_campaigns").select("status").eq("id", campaignId).single();
  let status = campaign?.status ?? "PROCESSING";
  if (pending === 0 && status !== "DRAFT" && status !== "CANCELLED") {
    status = cancelled > 0 && accepted === 0 && failedCount === 0 ? "CANCELLED"
      : failedCount > 0 && accepted > 0 ? "PARTIALLY_FAILED"
      : failedCount > 0 ? "FAILED" : "COMPLETED";
  } else if (pending > 0 && (status === "QUEUED" || status === "CANCEL_REQUESTED")) {
    status = "PROCESSING";
  }
  await admin.from("email_campaigns").update({
    status, queued_count: count("QUEUED") + count("PENDING") + count("PROCESSING"),
    accepted_count: accepted, failed_count: failedCount, cancelled_count: cancelled,
    completed_at: pending === 0 ? new Date().toISOString() : null,
  }).eq("id", campaignId);
}
