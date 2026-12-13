import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { getOwnedAccount } from "@/lib/email/accounts";
import { drainQueueSafely, refreshCampaign } from "@/lib/email/queue/process";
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
    if (campaign.status !== "DRAFT") {
      // Idempotent repeat start doubles as self-heal: drain due rows in
      // case the original worker never ran. ACCEPTED rows are never
      // re-claimed by the queue function.
      if (["QUEUED", "PROCESSING"].includes(campaign.status)) {
        await drainQueueSafely(25_000, 20);
        await refreshCampaign(id).catch(() => {});
        const { data: fresh } = await admin
          .from("email_campaigns").select("*").eq("id", id).single();
        return ok(fresh ?? campaign);
      }
      return ok(campaign);
    }

    await getOwnedAccount(user.id, campaign.sender_account_id);
    await admin.from("email_recipients").update({ status: "QUEUED" })
      .eq("campaign_id", id).eq("status", "PENDING");
    const { data: updated } = await admin.from("email_campaigns").update({
      status: "QUEUED", started_at: new Date().toISOString(),
      queued_count: campaign.total_recipients,
    }).eq("id", id).eq("status", "DRAFT").select("*").single();

    // Drain synchronously within a budget so failures are visible in logs
    // and small campaigns complete before responding. Anything left
    // (backoff/large batches) is drained by repeat start, campaign GET
    // self-heal, and the cron/internal endpoint.
    await drainQueueSafely(25_000, 20);
    await refreshCampaign(id).catch(() => {});
    const { data: fresh } = await admin
      .from("email_campaigns").select("*").eq("id", id).single();
    return ok(fresh ?? updated ?? campaign);
  } catch (error) {
    return fail(error);
  }
}
