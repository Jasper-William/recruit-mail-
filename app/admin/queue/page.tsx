import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";
import { requirePageAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { campaignRecipientCounts } from "@/lib/admin/operations";
import {
  campaignStatusLabel,
  errorHint,
  formatDateTime,
  messageStatusLabel,
} from "@/lib/email/labels";
import { AdminNav } from "../AdminNav";
import { QueueActions } from "./QueueActions";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Admin queue management: every user's bulk campaigns with per-status
 * recipient counts, expandable recipient detail, cancel-unsent and
 * retry-failed. UNKNOWN is never auto-retried. Subject only, no body.
 */
export default async function AdminQueuePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePageAdmin();
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] ?? "" : v ?? "");
  const page = Math.max(1, Number.parseInt(one(params.page), 10) || 1);
  const expandRaw = one(params.expand);
  const expandId = UUID_RE.test(expandRaw) ? expandRaw : "";
  const admin = supabaseAdmin();

  const [profilesResult, campaignsResult] = await Promise.all([
    admin.from("profiles").select("id,email"),
    admin
      .from("email_campaigns")
      .select("id,user_id,subject,status,total_recipients,created_at,started_at,completed_at", {
        count: "exact",
      })
      .order("created_at", { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
  ]);
  const campaigns = campaignsResult.data ?? [];
  const total = campaignsResult.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const emailById = new Map((profilesResult.data ?? []).map((p) => [p.id, p.email]));

  const campaignIds = campaigns.map((c) => c.id);
  const [recipientsResult, detailResult] = await Promise.all([
    campaignIds.length
      ? admin.from("email_recipients").select("campaign_id,status")
          .in("campaign_id", campaignIds).limit(20000)
      : Promise.resolve({ data: [] as Array<{ campaign_id: string; status: string }> }),
    expandId
      ? admin.from("email_recipients")
          .select("id,recipient_email,status,attempt_count,last_error_code,updated_at")
          .eq("campaign_id", expandId)
          .order("created_at", { ascending: true })
          .limit(200)
      : Promise.resolve({ data: [] }),
  ]);
  const counts = campaignRecipientCounts(recipientsResult.data ?? []);
  const detail = (detailResult.data ?? []) as Array<{
    id: string; recipient_email: string; status: string;
    attempt_count: number; last_error_code: string | null; updated_at: string;
  }>;

  const pageHref = (p: number) => `/admin/queue?page=${p}`;

  return (
    <PageShell title="队列任务" description="所有用户的批量发送批次。仅管理员可见，不含邮件正文。">
      <div className="space-y-6">
        <AdminNav active="/admin/queue" />
        <section className="glass rounded-[36px] px-7 py-9 sm:px-10" aria-label="批量任务列表">
          <p className="text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
            共 {total} 个批次 · 第 {page} / {totalPages} 页 ·
            「结果不确定」不会自动重发；取消只影响尚未交给服务商的邮件
          </p>
          <div className="mt-4 space-y-4">
            {campaigns.map((campaign) => {
              const c = counts.get(campaign.id);
              const cancellable = (c?.PENDING ?? 0) + (c?.QUEUED ?? 0);
              const expanded = expandId === campaign.id;
              return (
                <article key={campaign.id} className="glass-soft rounded-3xl px-5 py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-[16px] font-semibold">{campaign.subject}</h2>
                    <span className="text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
                      {formatDateTime(campaign.created_at)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[14px] text-[#3a3a3f] dark:text-[#e8e8ec]">
                    <Link className="underline" href={`/admin/users/${campaign.user_id}`}>
                      {emailById.get(campaign.user_id) ?? campaign.user_id}
                    </Link>
                    {" · "}{campaignStatusLabel(campaign.status)}
                    {" · 共 "}{campaign.total_recipients} 人
                  </p>
                  <p className="mt-1.5 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
                    已接受 {c?.ACCEPTED ?? 0} · 已排队 {(c?.QUEUED ?? 0) + (c?.PENDING ?? 0)}
                    {" · 发送中 "}{c?.PROCESSING ?? 0} · 失败 {c?.FAILED ?? 0}
                    {" · 结果不确定 "}{c?.UNKNOWN ?? 0} · 已取消 {c?.CANCELLED ?? 0}
                  </p>
                  <div className="mt-3 flex flex-wrap items-start gap-3">
                    <Link
                      className="btn-ghost !px-4 !py-2 text-[14px]"
                      href={expanded ? pageHref(page) : `/admin/queue?page=${page}&expand=${campaign.id}`}
                    >
                      {expanded ? "收起详情" : "展开详情"}
                    </Link>
                    <QueueActions
                      campaignId={campaign.id}
                      cancellable={cancellable}
                      failed={c?.FAILED ?? 0}
                    />
                  </div>
                  {expanded && (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full min-w-[560px] text-left text-[14px]">
                        <thead>
                          <tr className="border-b border-[#d8dce6] dark:border-white/15 text-[#6e6e73] dark:text-[#b8b8c0]">
                            <th className="py-2.5 pr-4 font-medium">收件人</th>
                            <th className="py-2.5 pr-4 font-medium">状态</th>
                            <th className="py-2.5 pr-4 font-medium">尝试次数</th>
                            <th className="py-2.5 font-medium">更新时间</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.map((r) => (
                            <tr key={r.id} className="border-b border-white/70 dark:border-white/15 align-top">
                              <td className="py-2.5 pr-4">{r.recipient_email}</td>
                              <td className="py-2.5 pr-4">
                                {messageStatusLabel(r.status)}
                                {errorHint(r.last_error_code) && (
                                  <span className="block text-[12px] text-[#6e6e73] dark:text-[#b8b8c0]">
                                    {errorHint(r.last_error_code)}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 pr-4">{r.attempt_count}</td>
                              <td className="py-2.5 whitespace-nowrap">{formatDateTime(r.updated_at)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {detail.length === 0 && (
                        <p className="py-6 text-center text-[#6e6e73] dark:text-[#b8b8c0]">该批次暂无收件人记录。</p>
                      )}
                      {detail.length >= 200 && (
                        <p className="mt-2 text-[12px] text-[#6e6e73] dark:text-[#b8b8c0]">仅显示前 200 位收件人。</p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
            {campaigns.length === 0 && (
              <p className="py-10 text-center text-[#6e6e73] dark:text-[#b8b8c0]">暂无批量发送批次。</p>
            )}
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
