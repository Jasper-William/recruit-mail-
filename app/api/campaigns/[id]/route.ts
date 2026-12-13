import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { drainQueueSafely, refreshCampaign } from "@/lib/email/queue/process";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const admin = supabaseAdmin();
    const { data: campaign, error } = await admin
      .from("email_campaigns").select("*").eq("id", id).single();
    if (error || !campaign) throw new ApiError(404, "CAMPAIGN_NOT_FOUND", "发送任务不存在");
    if (campaign.user_id !== user.id && user.role !== "ADMIN")
      throw new ApiError(403, "FORBIDDEN", "你没有权限查看此任务");
    // Self-heal: polling an in-flight campaign drains due rows, so a
    // campaign whose worker never ran still progresses while the user
    // watches. Claim is atomic; ACCEPTED/UNKNOWN are never re-sent.
    let current = campaign;
    if (["QUEUED", "PROCESSING"].includes(campaign.status)) {
      await drainQueueSafely(15_000, 20);
      await refreshCampaign(id).catch(() => {});
      const { data: fresh } = await admin
        .from("email_campaigns").select("*").eq("id", id).single();
      if (fresh) current = fresh;
    }
    const { data: recipients } = await admin
      .from("email_recipients")
      .select("id,recipient_email,status,attempt_count,last_error_code,last_error_message,accepted_at,last_attempt_at,next_attempt_at")
      .eq("campaign_id", id).order("created_at").limit(200);
    return ok({ ...current, recipients: recipients ?? [] });
  } catch (error) {
    return fail(error);
  }
}
