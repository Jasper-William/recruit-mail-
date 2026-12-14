import { requireAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { buildCsv, auditActionLabel } from "@/lib/admin/analytics";
import { EXPORT_LABELS, parseExportKind } from "@/lib/admin/operations";
import {
  PROFILE_STATUS_LABELS,
} from "@/lib/admin/dashboard";
import { SENDING_TYPE_LABELS, messageStatusLabel } from "@/lib/email/labels";
import { ApiError, fail } from "@/lib/utils/api";

export const runtime = "nodejs";

const MAX_EXPORT_ROWS = 5000;

/**
 * Admin data backup export: users / send history / audit log as CSV
 * (Excel-openable, formula-injection safe via buildCsv). No bodies, no
 * credentials, no tokens. Every export is audited.
 */
export async function GET(request: Request) {
  try {
    const adminUser = await requireAdmin();
    const kind = parseExportKind(new URL(request.url).searchParams.get("kind"));
    if (!kind) throw new ApiError(400, "VALIDATION_ERROR", "导出类型不正确");
    const admin = supabaseAdmin();
    let headers: string[] = [];
    let rows: unknown[][] = [];

    if (kind === "users") {
      const [profilesResult, accountsResult] = await Promise.all([
        admin.from("profiles")
          .select("id,email,role,status,display_name,created_at")
          .order("created_at", { ascending: true }).limit(MAX_EXPORT_ROWS),
        admin.from("email_accounts")
          .select("user_id,provider,email_address,connection_status,is_default"),
      ]);
      if (profilesResult.error) throw profilesResult.error;
      const boxesByUser = new Map<string, string[]>();
      for (const box of accountsResult.data ?? []) {
        const list = boxesByUser.get(box.user_id) ?? [];
        list.push(`${box.email_address}（${box.provider}·${box.connection_status}${box.is_default ? "·默认" : ""}）`);
        boxesByUser.set(box.user_id, list);
      }
      headers = ["邮箱", "姓名", "角色", "状态", "发件邮箱", "创建时间"];
      rows = (profilesResult.data ?? []).map((p) => [
        p.email,
        p.display_name ?? "",
        p.role === "ADMIN" ? "管理员" : "普通用户",
        PROFILE_STATUS_LABELS[p.status] ?? p.status,
        (boxesByUser.get(p.id) ?? []).join("；"),
        p.created_at,
      ]);
    } else if (kind === "history") {
      const [profilesResult, messagesResult] = await Promise.all([
        admin.from("profiles").select("id,email"),
        admin.from("email_messages")
          .select("user_id,recipient_email,subject,sending_type,status,error_code,created_at,sent_at")
          .order("created_at", { ascending: false }).limit(MAX_EXPORT_ROWS),
      ]);
      if (messagesResult.error) throw messagesResult.error;
      const emailById = new Map((profilesResult.data ?? []).map((p) => [p.id, p.email]));
      headers = ["时间", "发送用户", "收件人", "主题", "类型", "状态", "错误码"];
      rows = (messagesResult.data ?? []).map((m) => [
        m.sent_at ?? m.created_at,
        emailById.get(m.user_id) ?? m.user_id,
        m.recipient_email,
        m.subject,
        SENDING_TYPE_LABELS[m.sending_type] ?? m.sending_type,
        messageStatusLabel(m.status),
        m.error_code ?? "",
      ]);
    } else {
      const [profilesResult, logsResult] = await Promise.all([
        admin.from("profiles").select("id,email"),
        admin.from("audit_logs")
          .select("actor_user_id,action,target_type,target_id,created_at")
          .order("created_at", { ascending: false }).limit(MAX_EXPORT_ROWS),
      ]);
      if (logsResult.error) throw logsResult.error;
      const emailById = new Map((profilesResult.data ?? []).map((p) => [p.id, p.email]));
      headers = ["时间", "操作人", "操作", "对象类型", "对象"];
      rows = (logsResult.data ?? []).map((log) => [
        log.created_at,
        log.actor_user_id ? emailById.get(log.actor_user_id) ?? log.actor_user_id : "系统",
        auditActionLabel(log.action),
        log.target_type,
        log.target_id ? emailById.get(log.target_id) ?? log.target_id : "",
      ]);
    }

    await writeAudit(adminUser.id, "ADMIN_DATA_EXPORTED", "export", kind, {
      kind,
      label: EXPORT_LABELS[kind],
      rows: rows.length,
    });
    return new Response(buildCsv(headers, rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="link-hr-${kind}-export.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return fail(error);
  }
}
