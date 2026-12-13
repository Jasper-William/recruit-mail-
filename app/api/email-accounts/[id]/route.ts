import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { action } = (await request.json().catch(() => ({}))) as { action?: string };
    const admin = supabaseAdmin();
    const { data: account, error } = await admin.from("email_accounts").select("*").eq("id", id).single();
    if (error || !account) throw new ApiError(404, "EMAIL_ACCOUNT_NOT_FOUND", "发件邮箱不存在");
    if (account.user_id !== user.id) throw new ApiError(403, "FORBIDDEN", "你没有权限操作此邮箱");

    if (action === "default") {
      await admin.from("email_accounts").update({ is_default: false }).eq("user_id", user.id);
      await admin.from("email_accounts").update({ is_default: true }).eq("id", id);
      return ok({ id, is_default: true });
    }
    if (action === "disconnect") {
      await admin.from("email_credentials").delete().eq("email_account_id", id);
      await admin.from("email_accounts").update({
        connection_status: "DISCONNECTED", is_default: false,
      }).eq("id", id);
      await writeAudit(user.id, "EMAIL_ACCOUNT_DISCONNECTED", "email_account", id, { provider: account.provider });
      return ok({ id, disconnected: true });
    }
    throw new ApiError(400, "VALIDATION_ERROR", "未知操作");
  } catch (error) {
    return fail(error);
  }
}
