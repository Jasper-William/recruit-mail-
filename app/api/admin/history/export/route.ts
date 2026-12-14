import { requireAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { buildCsv, dayBounds, parseHistoryFilters } from "@/lib/admin/analytics";
import { SENDING_TYPE_LABELS, messageStatusLabel } from "@/lib/email/labels";

export const runtime = "nodejs";

const MAX_EXPORT_ROWS = 5000;

/**
 * Admin-only CSV export of global send history (Excel-openable).
 * Same whitelist filters as /admin/history; no bodies or credentials.
 */
export async function GET(request: Request) {
  const adminUser = await requireAdmin();
  const url = new URL(request.url);
  const filters = parseHistoryFilters(Object.fromEntries(url.searchParams.entries()));
  const bounds = dayBounds(filters.dateFrom, filters.dateTo);
  const admin = supabaseAdmin();

  let query = admin
    .from("email_messages")
    .select("user_id,recipient_email,subject,sending_type,status,error_code,created_at,sent_at")
    .order("created_at", { ascending: false })
    .limit(MAX_EXPORT_ROWS);
  if (filters.userId) query = query.eq("user_id", filters.userId);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.search) query = query.ilike("recipient_email", `%${filters.search}%`);
  if (bounds.from) query = query.gte("created_at", bounds.from);
  if (bounds.to) query = query.lt("created_at", bounds.to);

  const [profilesResult, messagesResult] = await Promise.all([
    admin.from("profiles").select("id,email"),
    query,
  ]);
  if (messagesResult.error) throw messagesResult.error;
  const emailById = new Map((profilesResult.data ?? []).map((p) => [p.id, p.email]));
  const rows = (messagesResult.data ?? []).map((m) => [
    m.sent_at ?? m.created_at,
    emailById.get(m.user_id) ?? m.user_id,
    m.recipient_email,
    m.subject,
    SENDING_TYPE_LABELS[m.sending_type] ?? m.sending_type,
    messageStatusLabel(m.status),
    m.error_code ?? "",
  ]);
  await writeAudit(adminUser.id, "ADMIN_VIEWED_HISTORY", "email_messages", undefined, {
    scope: "admin_history_export",
    rows: rows.length,
  });

  const csv = buildCsv(
    ["时间", "发送用户", "收件人", "主题", "类型", "状态", "错误码"],
    rows,
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="link-hr-send-history.csv"',
      "Cache-Control": "no-store",
    },
  });
}
