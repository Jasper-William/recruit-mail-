import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";
import { requirePageAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { auditActionLabel } from "@/lib/admin/analytics";
import { formatDateTime } from "@/lib/email/labels";
import { AdminNav } from "../AdminNav";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 30;

/** Admin audit log: who did what to whom. Metadata never holds secrets. */
export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePageAdmin();
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] ?? "" : v ?? "");
  const action = one(params.action).slice(0, 80);
  const actor = one(params.actor);
  const page = Math.max(1, Number.parseInt(one(params.page), 10) || 1);
  const admin = supabaseAdmin();

  let query = admin
    .from("audit_logs")
    .select("id,actor_user_id,action,target_type,target_id,metadata,created_at", {
      count: "exact",
    })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (action) query = query.eq("action", action);
  if (/^[0-9a-f-]{36}$/i.test(actor)) query = query.eq("actor_user_id", actor);

  const [profilesResult, logsResult, actionsResult] = await Promise.all([
    admin.from("profiles").select("id,email").order("created_at", { ascending: true }),
    query,
    admin.from("audit_logs").select("action").order("created_at", { ascending: false }).limit(500),
  ]);
  const profiles = profilesResult.data ?? [];
  const emailById = new Map(profiles.map((p) => [p.id, p.email]));
  const logs = logsResult.data ?? [];
  const total = logsResult.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const actions = [...new Set((actionsResult.data ?? []).map((r) => r.action))].sort();

  const pageHref = (p: number) => {
    const q = new URLSearchParams();
    if (action) q.set("action", action);
    if (actor) q.set("actor", actor);
    q.set("page", String(p));
    return `/admin/audit?${q.toString()}`;
  };

  return (
    <PageShell title="操作审计" description="管理员与系统关键操作记录。仅管理员可见。">
      <div className="space-y-6">
        <AdminNav active="/admin/audit" />
        <section className="glass rounded-[36px] px-7 py-9 sm:px-10" aria-label="审计日志">
          <form method="get" className="grid gap-3 sm:grid-cols-3">
            <label className="text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
              操作类型
              <select name="action" defaultValue={action} className="field mt-1.5 w-full">
                <option value="">全部操作</option>
                {actions.map((a) => (
                  <option key={a} value={a}>{auditActionLabel(a)}</option>
                ))}
              </select>
            </label>
            <label className="text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
              操作人
              <select name="actor" defaultValue={actor} className="field mt-1.5 w-full">
                <option value="">全部用户</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>{p.email}</option>
                ))}
              </select>
            </label>
            <div className="flex items-end gap-2">
              <button type="submit" className="btn-primary !px-5 !py-2.5 text-[14px]">筛选</button>
              <Link href="/admin/audit" className="btn-ghost !px-5 !py-2.5 text-[14px]">重置</Link>
            </div>
          </form>

          <p className="mt-6 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">共 {total} 条 · 第 {page} / {totalPages} 页</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[14px]">
              <thead>
                <tr className="border-b border-[#d8dce6] dark:border-white/15 text-[#6e6e73] dark:text-[#b8b8c0]">
                  <th className="py-3 pr-4 font-medium">时间</th>
                  <th className="py-3 pr-4 font-medium">操作人</th>
                  <th className="py-3 pr-4 font-medium">操作</th>
                  <th className="py-3 font-medium">对象</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-b border-white/70 dark:border-white/15 align-top">
                    <td className="py-3.5 pr-4 whitespace-nowrap">{formatDateTime(log.created_at)}</td>
                    <td className="py-3.5 pr-4">
                      {log.actor_user_id
                        ? emailById.get(log.actor_user_id) ?? log.actor_user_id
                        : "系统"}
                    </td>
                    <td className="py-3.5 pr-4">{auditActionLabel(log.action)}</td>
                    <td className="py-3.5">
                      {log.target_type}
                      {log.target_id && emailById.get(log.target_id)
                        ? ` · ${emailById.get(log.target_id)}`
                        : log.target_id
                          ? ` · ${log.target_id}`
                          : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {logs.length === 0 && <p className="py-10 text-center text-[#6e6e73] dark:text-[#b8b8c0]">暂无审计记录。</p>}
          </div>

          <div className="mt-6 flex items-center justify-center gap-3 text-[14px]">
            {page > 1 && <Link className="btn-ghost !px-4 !py-2" href={pageHref(page - 1)}>上一页</Link>}
            <span className="text-[#6e6e73] dark:text-[#b8b8c0]">{page} / {totalPages}</span>
            {page < totalPages && <Link className="btn-ghost !px-4 !py-2" href={pageHref(page + 1)}>下一页</Link>}
          </div>
        </section>
      </div>
    </PageShell>
  );
}
