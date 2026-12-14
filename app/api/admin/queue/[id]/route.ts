import { after } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import {
  drainQueue,
  recordRecipientHistory,
  refreshCampaign,
} from "@/lib/email/queue/process";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";
export const maxDuration = 60;

const schema = z.object({ action: z.enum(["cancel", "retry-failed"]) });

/**
 * Admin queue operations on any user's campaign. Same semantics as the
 * owner routes: cancel only PENDING/QUEUED (never handed to provider),
 * retry only FAILED; ACCEPTED is never resent and UNKNOWN is never
 * auto-retried. Every operation is audited.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const adminUser = await requireAdmin();
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "请检查输入内容");
    const { id } = await params;
    const admin = supabaseAdmin();
    const { data: campaign, error } = await admin
      .from("email_campaigns").select("*").eq("id", id).single();
    if (error || !campaign) throw new ApiError(404, "CAMPAIGN_NOT_FOUND", "发送任务不存在");

    if (parsed.data.action === "cancel") {
      const { data: cancelledRows } = await admin.from("email_recipients")
        .update({ status: "CANCELLED", next_attempt_at: null, lease_expires_at: null, locked_by: null })
        .eq("campaign_id", id).in("status", ["PENDING", "QUEUED"])
        .select("id,recipient_email");
      for (const recipient of cancelledRows ?? []) {
        await recordRecipientHistory(campaign, recipient, { status: "CANCELLED" });
      }
      await refreshCampaign(id);
      await writeAudit(adminUser.id, "ADMIN_CAMPAIGN_CANCELLED", "email_campaign", id, {
        owner_user_id: campaign.user_id,
        cancelled: cancelledRows?.length ?? 0,
      });
      return ok({ cancelled: cancelledRows?.length ?? 0 });
    }

    const { data: requeued, error: updateError } = await admin.from("email_recipients")
      .update({
        status: "QUEUED", attempt_count: 0, next_attempt_at: null,
        lease_expires_at: null, locked_by: null,
        last_error_code: null, last_error_message: null,
      })
      .eq("campaign_id", id).eq("status", "FAILED")
      .select("id");
    if (updateError) throw updateError;
    const count = requeued?.length ?? 0;
    if (count > 0) {
      await admin.from("email_campaigns")
        .update({ status: "QUEUED", completed_at: null }).eq("id", id);
      after(async () => {
        try { await drainQueue(50_000, 20); } catch { console.error("queue_batch_failed"); }
        await refreshCampaign(id).catch(() => {});
      });
    }
    await writeAudit(adminUser.id, "ADMIN_CAMPAIGN_RETRIED", "email_campaign", id, {
      owner_user_id: campaign.user_id,
      requeued: count,
    });
    return ok({ requeued: count });
  } catch (error) {
    return fail(error);
  }
}
