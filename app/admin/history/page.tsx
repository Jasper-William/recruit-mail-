import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";
import { requirePageAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import {
  MESSAGE_STATUSES,
  dayBounds,
  parseHistoryFilters,
} from "@/lib/admin/analytics";
import {
  SENDING_TYPE_LABELS,
  errorHint,
  formatDateTime,
  messageStatusLabel,
} from "@/lib/email/labels";
import { AdminNav } from "../AdminNav";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

interface MessageRow {
  id: string;
  user_id: string;
  recipient_email: string;
  subject: string;
  sending_type: string;
  status: string;
  error_code: string | null;
  created_at: string;
  sent_at: string | null;
}

/**
 * Global send history for admins: every user's records, filterable and
 * exportable. Subject/recipient/status only — bodies are never stored,
 * credentials never shown. Viewing is audited.
 */
export default async function AdminHistoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const adminUser = await requirePageAdmin();
  const filters = parseHistoryFilters(await searchParams);
  const admin = supabaseAdmin();
  const bounds = dayBounds(filters.dateFrom, filters.dateTo);

  let query = admin
    .from("email_messages")
    .select(
      "id,user_id,recipient_email,subject,sending_type,status,error_code,created_at,sent_at",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .range((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE - 1);
  if (filters.userId) query = query.eq("user_id", filters.userId);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.search) query = query.ilike("recipient_email", `%${filters.search}%`);
  if (bounds.from) query = query.gte("created_at", bounds.from);
  if (bounds.to) query = query.lt("created_at", bounds.to);

  const [profilesResult, messagesResult] = await Promise.all([
    admin.from("profiles").select("id,email").order("created_at", { ascending: true }),
    query,
  ]);
  await writeAudit(adminUser.id, "ADMIN_VIEWED_HISTORY", "email_messages", undefined, {
    scope: "admin_history_page",
  });

  const profiles = profilesResult.data ?? [];
  const emailById = new Map(profiles.map((p) => [p.id, p.email]));
  const items = (messagesResult.data ?? []) as MessageRow[];
  const total = messagesResult.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageHref = (page: number) => {
    const params = new URLSearchParams();
    if (filters.userId) params.set("userId", filters.userId);
    if (filters.status) params.set("status", filters.status);
    if (filters.search) params.set("search", filters.search);
    if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
    if (filters.dateTo) params.set("dateTo", filters.dateTo);
    params.set("page", String(page));
    return `/admin/history?${params.toString()}`;
  };
  const exportParams = new URLSearchParams();
  if (filters.userId) exportParams.set("userId", filters.userId);
  if (filters.status) exportParams.set("status", filters.status);
  if (filters.search) exportParams.set("search", filters.search);
  if (filters.dateFrom) exportParams.set("dateFrom", filters.dateFrom);
  if (filters.dateTo) exportParams.set("dateTo", filters.dateTo);

  return (
    <PageShell title="全局发送记录" description="所有用户的发送历史。仅管理员可见，不含邮件正文。">
      <div className="space-y-6">
        <AdminNav active="/admin/history" />
        <section className="glass rounded-[36px] px-7 py-9 sm:px-10" aria-label="发送记录">
          <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
              用户
              <select name="userId" defaultValue={filters.userId} className="field mt-1.5 w-full">
                <option value="">全部用户</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>{p.email}</option>
                ))}
              </select>
            </label>
            <label className="text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
              状态
              <select name="status" defaultValue={filters.status} className="field mt-1.5 w-full">
                <option value="">全部状态</option>
                {MESSAGE_STATUSES.map((s) => (
                  <option key={s} value={s}>{messageStatusLabel(s)}</option>
                ))}
              </select>
            </label>
            <label className="text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
              搜索收件人
              <input
                name="search"
                defaultValue={filters.search}
                placeholder="candidate@example.com"
                className="field mt-1.5 w-full"
              />
            </label>
            <label className="text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
              起始日期
              <input type="date" name="dateFrom" defaultValue={filters.dateFrom} className="field mt-1.5 w-full" />
            </label>
            <label className="text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
              结束日期
              <input type="date" name="dateTo" defaultValue={filters.dateTo} className="field mt-1.5 w-full" />
            </label>
            <div className="flex items-end gap-2">
              <button type="submit" className="btn-primary !px-5 !py-2.5 text-[14px]">筛选</button>
              <Link href="/admin/history" className="btn-ghost !px-5 !py-2.5 text-[14px]">重置</Link>
              <a
                href={`/api/admin/history/export?${exportParams.toString()}`}
                className="btn-ghost !px-5 !py-2.5 text-[14px]"
              >
                导出 CSV
              </a>
            </div>
          </form>

          <p className="mt-6 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
            共 {total} 条 · 第 {filters.page} / {totalPages} 页 · 「服务商已接受」不代表已送达
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[14px]">
              <thead>
                <tr className="border-b border-[#d8dce6] dark:border-white/15 text-[#6e6e73] dark:text-[#b8b8c0]">
                  <th className="py-3 pr-4 font-medium">时间</th>
                  <th className="py-3 pr-4 font-medium">发送用户</th>
                  <th className="py-3 pr-4 font-medium">收件人</th>
                  <th className="py-3 pr-4 font-medium">主题</th>
                  <th className="py-3 pr-4 font-medium">类型</th>
                  <th className="py-3 font-medium">状态</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-b border-white/70 dark:border-white/15 align-top">
                    <td className="py-3.5 pr-4 whitespace-nowrap">
                      {formatDateTime(item.sent_at ?? item.created_at)}
                    </td>
                    <td className="py-3.5 pr-4">
                      <Link className="underline" href={`/admin/users/${item.user_id}`}>
                        {emailById.get(item.user_id) ?? item.user_id}
                      </Link>
                    </td>
                    <td className="py-3.5 pr-4">{item.recipient_email}</td>
                    <td className="py-3.5 pr-4">{item.subject}</td>
                    <td className="py-3.5 pr-4 whitespace-nowrap">
                      {SENDING_TYPE_LABELS[item.sending_type] ?? item.sending_type}
                    </td>
                    <td className="py-3.5">
                      {messageStatusLabel(item.status)}
                      {errorHint(item.error_code) && (
                        <span className="block text-[12px] text-[#6e6e73] dark:text-[#b8b8c0]">
                          {errorHint(item.error_code)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {items.length === 0 && (
              <p className="py-10 text-center text-[#6e6e73] dark:text-[#b8b8c0]">没有符合条件的发送记录。</p>
            )}
          </div>

          <div className="mt-6 flex items-center justify-center gap-3 text-[14px]">
            {filters.page > 1 && (
              <Link className="btn-ghost !px-4 !py-2" href={pageHref(filters.page - 1)}>上一页</Link>
            )}
            <span className="text-[#6e6e73] dark:text-[#b8b8c0]">{filters.page} / {totalPages}</span>
            {filters.page < totalPages && (
              <Link className="btn-ghost !px-4 !py-2" href={pageHref(filters.page + 1)}>下一页</Link>
            )}
          </div>
        </section>
      </div>
    </PageShell>
  );
}
