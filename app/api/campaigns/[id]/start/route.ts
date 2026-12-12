import { after } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { getOwnedAccount } from "@/lib/email/accounts";
import { processQueueBatch, refreshCampaign } from "@/lib/email/queue/process";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Queue a campaign. Repeat starts are idempotent and never re-send ACCEPTED rows. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const admin = supabaseAdmin();
    const { data: campaign, error } = await admin
      .from("email_campaigns").select("*").eq("id", id).single();
    if (error || !campaign) throw new ApiError(404, "CAMPAIGN_NOT_FOUND", "发送任务不存在");
    if (campaign.user_id !== user.id) throw new ApiError(403, "FORBIDDEN", "你没有权限操作此任务");
    if (campaign.status !== "DRAFT") return ok(campaign); // idempotent repeat start

    await getOwnedAccount(user.id, campaign.sender_account_id);
    await admin.from("email_recipients").update({ status: "QUEUED" })
      .eq("campaign_id", id).eq("status", "PENDING");
    const { data: updated } = await admin.from("email_campaigns").update({
      status: "QUEUED", started_at: new Date().toISOString(),
      queued_count: campaign.total_recipients,
    }).eq("id", id).eq("status", "DRAFT").select("*").single();

    // Process batches after responding; the cron/internal endpoint drains
    // anything left (e.g. after a function timeout). See docs/DEPLOYMENT.md.
    after(async () => {
      try {
        for (let i = 0; i < 10; i++) {
          const result = await processQueueBatch(20);
          if (result.claimed === 0) break;
        }
      } catch { console.error("queue_batch_failed"); }
      await refreshCampaign(id).catch(() => {});
    });
    return ok(updated ?? campaign);
  } catch (error) {
    return fail(error);
  }
}
