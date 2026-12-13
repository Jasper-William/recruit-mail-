import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";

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
    const { data: recipients } = await admin
      .from("email_recipients")
      .select("id,recipient_email,status,attempt_count,last_error_code,last_error_message,accepted_at,last_attempt_at,next_attempt_at")
      .eq("campaign_id", id).order("created_at").limit(200);
    return ok({ ...campaign, recipients: recipients ?? [] });
  } catch (error) {
    return fail(error);
  }
}
