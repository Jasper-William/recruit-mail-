import { after } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { drainQueue, refreshCampaign } from "@/lib/email/queue/process";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Requeue only FAILED recipients of a campaign. ACCEPTED rows are never
 * resent and UNKNOWN rows are never auto-retried (manual review first).
 */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const admin = supabaseAdmin();
    const { data: campaign, error } = await admin
      .from("email_campaigns").select("*").eq("id", id).single();
    if (error || !campaign) throw new ApiError(404, "CAMPAIGN_NOT_FOUND", "发送任务不存在");
    if (campaign.user_id !== user.id) throw new ApiError(403, "FORBIDDEN", "你没有权限操作此任务");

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
    return ok({ requeued: count });
  } catch (error) {
    return fail(error);
  }
}
