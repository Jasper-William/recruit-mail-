import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { recordRecipientHistory, refreshCampaign } from "@/lib/email/queue/process";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";

/** Cancel only recipients not yet handed to the provider. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const admin = supabaseAdmin();
    const { data: campaign, error } = await admin
      .from("email_campaigns").select("*").eq("id", id).single();
    if (error || !campaign) throw new ApiError(404, "CAMPAIGN_NOT_FOUND", "发送任务不存在");
    if (campaign.user_id !== user.id) throw new ApiError(403, "FORBIDDEN", "你没有权限操作此任务");
    const { data: cancelledRows } = await admin.from("email_recipients")
      .update({ status: "CANCELLED", next_attempt_at: null, lease_expires_at: null, locked_by: null })
      .eq("campaign_id", id).in("status", ["PENDING", "QUEUED"])
      .select("id,recipient_email");
    for (const recipient of cancelledRows ?? []) {
      await recordRecipientHistory(campaign, recipient, { status: "CANCELLED" });
    }
    await refreshCampaign(id);
    const { data: updated } = await admin.from("email_campaigns").select("*").eq("id", id).single();
    return ok(updated ?? campaign);
  } catch (error) {
    return fail(error);
  }
}
