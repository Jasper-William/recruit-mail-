import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const url = new URL(request.url);
    const page = Math.min(10000, Math.max(1, Math.floor(Number(url.searchParams.get("page"))) || 1));
    const pageSize = Math.min(100, Math.max(1, Math.floor(Number(url.searchParams.get("pageSize"))) || 20));
    const admin = supabaseAdmin();
    let query = admin
      .from("email_messages")
      .select("id,created_at,sent_at,sending_type,recipient_email,subject,status,error_code,error_message,campaign_id,email_accounts(email_address)", { count: "exact" })
      .order("created_at", { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);
    // Ordinary users only ever see their own records; admins may see all.
    if (user.role !== "ADMIN") query = query.eq("user_id", user.id);
    const status = url.searchParams.get("status");
    if (status) query = query.eq("status", status);
    const sendingType = url.searchParams.get("sendingType");
    if (sendingType) query = query.eq("sending_type", sendingType);
    const senderAccountId = url.searchParams.get("senderAccountId");
    if (senderAccountId) query = query.eq("email_account_id", senderAccountId);
    const search = url.searchParams.get("recipientSearch");
    if (search) query = query.ilike("recipient_email", `%${search.replace(/[%_]/g, "")}%`);
    const dateFrom = url.searchParams.get("dateFrom");
    if (dateFrom) query = query.gte("created_at", dateFrom);
    const dateTo = url.searchParams.get("dateTo");
    if (dateTo) query = query.lte("created_at", dateTo);
    const { data, error, count } = await query;
    if (error) throw error;
    if (user.role === "ADMIN") await writeAudit(user.id, "ADMIN_VIEWED_HISTORY", "email_messages");
    return ok({ items: data ?? [], page, pageSize, total: count ?? 0 });
  } catch (error) {
    return fail(error);
  }
}
