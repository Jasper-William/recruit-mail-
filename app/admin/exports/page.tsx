import { PageShell } from "@/components/layout/PageShell";
import { requirePageAdmin } from "@/lib/auth/session";
import { EXPORT_KINDS, EXPORT_LABELS } from "@/lib/admin/operations";
import { AdminNav } from "../AdminNav";

export const dynamic = "force-dynamic";

const DESCRIPTIONS: Record<string, string> = {
  users: "全部用户、角色、状态与发件邮箱连接情况",
  history: "全部发送记录（不含邮件正文），最近 5000 条",
  audit: "全部关键操作记录，最近 5000 条",
};

/** Admin data backup export entry points; downloads are audited. */
export default async function AdminExportsPage() {
  await requirePageAdmin();
  return (
    <PageShell title="数据导出" description="用户、发送历史与审计日志备份导出。仅管理员可见，导出会记入审计。">
      <div className="space-y-6">
        <AdminNav active="/admin/exports" />
        <section className="glass rounded-[36px] px-7 py-9 sm:px-10" aria-label="数据导出">
          <div className="grid gap-4 sm:grid-cols-3">
            {EXPORT_KINDS.map((kind) => (
              <div key={kind} className="glass-soft rounded-3xl px-5 py-5">
                <h2 className="text-[16px] font-semibold">{EXPORT_LABELS[kind]}</h2>
                <p className="mt-2 text-[13px] leading-relaxed text-[#6e6e73] dark:text-[#b8b8c0]">
                  {DESCRIPTIONS[kind]}
                </p>
                <a
                  href={`/api/admin/export?kind=${kind}`}
                  className="btn-primary mt-4 inline-block !px-5 !py-2.5 text-[14px]"
                >
                  导出 CSV
                </a>
              </div>
            ))}
          </div>
          <p className="mt-5 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
            CSV 可直接用 Excel 打开。导出不含邮件正文、密码与任何凭证；每次导出都会写入审计日志。
          </p>
        </section>
      </div>
    </PageShell>
  );
}
