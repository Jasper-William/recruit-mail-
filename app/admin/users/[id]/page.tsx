import Link from "next/link";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/layout/PageShell";
import { requirePageAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import {
  CONNECTION_STATUS_LABELS,
  PROFILE_STATUS_LABELS,
  startOfTodayShanghai,
} from "@/lib/admin/dashboard";
import { auditActionLabel } from "@/lib/admin/analytics";
import {
  SENDING_TYPE_LABELS,
  formatDateTime,
  messageStatusLabel, providerLabel } from "@/lib/email/labels";
import { AdminNav } from "../../AdminNav";
import { InviteActions } from "../../InviteActions";
import { UserStatusActions } from "./UserStatusActions";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Admin user detail: profile, mailboxes, send/AI volume, recent activity. */
export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePageAdmin();
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const admin = supabaseAdmin();
  const todayStart = startOfTodayShanghai();
  const countOf = (q: PromiseLike<{ count: number | null }>) => q.then((r) => r.count ?? 0);

  const [
    profileResult,
    mailboxesResult,
    sentToday,
    sentTotal,
    failedTotal,
    aiToday,
    aiTotal,
    recentMessages,
    recentAudit,
  ] = await Promise.all([
    admin.from("profiles").select("id,email,role,status,created_at").eq("id", id).maybeSingle(),
    admin
      .from("email_accounts")
      .select("provider,email_address,connection_status,is_default,last_verified_at,created_at")
      .eq("user_id", id)
      .order("is_default", { ascending: false }),
    countOf(admin.from("email_messages").select("id", { count: "exact", head: true })
      .eq("user_id", id).eq("status", "ACCEPTED").gte("sent_at", todayStart)),
    countOf(admin.from("email_messages").select("id", { count: "exact", head: true })
      .eq("user_id", id).eq("status", "ACCEPTED")),
    countOf(admin.from("email_messages").select("id", { count: "exact", head: true })
      .eq("user_id", id).eq("status", "FAILED")),
    countOf(admin.from("ai_generation_events").select("id", { count: "exact", head: true })
      .eq("user_id", id).gte("created_at", todayStart)),
    countOf(admin.from("ai_generation_events").select("id", { count: "exact", head: true })
      .eq("user_id", id)),
    admin.from("email_messages")
      .select("id,recipient_email,subject,sending_type,status,created_at,sent_at")
      .eq("user_id", id).order("created_at", { ascending: false }).limit(10),
    admin.from("audit_logs")
      .select("id,action,target_type,created_at")
      .or(`actor_user_id.eq.${id},target_id.eq.${id}`)
      .order("created_at", { ascending: false }).limit(10),
  ]);

  const profile = profileResult.data;
  if (!profile) notFound();
  const mailboxes = mailboxesResult.data ?? [];

  const stats = [
    { label: "今日发送", value: sentToday },
    { label: "累计发送", value: sentTotal },
    { label: "失败数", value: failedTotal },
    { label: "今日 AI 生成", value: aiToday },
    { label: "累计 AI 生成", value: aiTotal },
  ];

  return (
    <PageShell title="用户详情" description={profile.email}>
      <div className="space-y-6">
        <AdminNav active="/admin/users" />

        <section className="glass rounded-[36px] px-7 py-9 sm:px-10" aria-label="基本信息">
          <h2 className="text-[19px] font-semibold">基本信息</h2>
          <dl className="mt-5 grid gap-3 text-[15px] sm:grid-cols-2">
            <div><dt className="text-[#6e6e73] dark:text-[#b8b8c0]">邮箱</dt><dd className="mt-0.5 font-medium">{profile.email}</dd></div>
            <div><dt className="text-[#6e6e73] dark:text-[#b8b8c0]">角色</dt><dd className="mt-0.5 font-medium">{profile.role === "ADMIN" ? "管理员" : "普通用户"}</dd></div>
            <div><dt className="text-[#6e6e73] dark:text-[#b8b8c0]">账号状态</dt><dd className="mt-0.5 font-medium">{PROFILE_STATUS_LABELS[profile.status] ?? profile.status}</dd></div>
            <div><dt className="text-[#6e6e73] dark:text-[#b8b8c0]">创建时间</dt><dd className="mt-0.5 font-medium">{formatDateTime(profile.created_at)}</dd></div>
          </dl>
          <div className="mt-6 space-y-3">
            {profile.status === "INVITED" && <InviteActions userId={profile.id} email={profile.email} />}
            <UserStatusActions userId={profile.id} status={profile.status} />
            <Link className="btn-ghost !px-4 !py-2 text-[14px]" href={`/admin/history?userId=${profile.id}`}>
              查看该用户发送记录
            </Link>
          </div>
        </section>

        <section className="glass rounded-[36px] px-7 py-9 sm:px-10" aria-label="用量概览">
          <h2 className="text-[19px] font-semibold">用量概览</h2>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {stats.map((s) => (
              <div key={s.label} className="glass-soft rounded-3xl px-5 py-4 text-center">
                <div className="text-[28px] font-semibold leading-none">{s.value}</div>
                <div className="mt-2 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">{s.label}</div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">发送数按「服务商已接受」统计，不代表已送达。</p>
        </section>

        <section className="glass rounded-[36px] px-7 py-9 sm:px-10" aria-label="邮箱连接">
          <h2 className="text-[19px] font-semibold">邮箱连接</h2>
          {mailboxes.length === 0 ? (
            <p className="mt-4 text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">未连接邮箱。</p>
          ) : (
            <ul className="mt-4 space-y-3 text-[14px]">
              {mailboxes.map((m) => (
                <li key={`${m.provider}-${m.email_address}`} className="glass-soft rounded-3xl px-5 py-4">
                  <span className="font-medium">{m.email_address}</span>
                  <span className="text-[#6e6e73] dark:text-[#b8b8c0]">（{providerLabel(m.provider)}）</span>
                  {m.is_default && (
                    <span className="ml-2 rounded-full bg-white/80 dark:bg-white/10 px-2 py-0.5 text-[12px] font-medium">默认发件箱</span>
                  )}
                  <span className="mt-1 block text-[#3a3a3f] dark:text-[#e8e8ec]">
                    {CONNECTION_STATUS_LABELS[m.connection_status] ?? m.connection_status}
                    {m.last_verified_at && ` · 最近验证 ${formatDateTime(m.last_verified_at)}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="glass rounded-[36px] px-7 py-9 sm:px-10" aria-label="最近活动">
          <h2 className="text-[19px] font-semibold">最近发送</h2>
          {(recentMessages.data ?? []).length === 0 ? (
            <p className="mt-4 text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">暂无发送记录。</p>
          ) : (
            <ul className="mt-4 space-y-3 text-[14px]">
              {(recentMessages.data ?? []).map((m) => (
                <li key={m.id} className="glass-soft rounded-3xl px-5 py-4">
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-medium">{m.recipient_email}</span>
                    <span className="text-[#6e6e73] dark:text-[#b8b8c0]">{formatDateTime(m.sent_at ?? m.created_at)}</span>
                  </div>
                  <div className="mt-1 text-[#3a3a3f] dark:text-[#e8e8ec]">
                    {m.subject} · {SENDING_TYPE_LABELS[m.sending_type] ?? m.sending_type} · {messageStatusLabel(m.status)}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <h3 className="mt-7 text-[16px] font-semibold">最近相关操作</h3>
          {(recentAudit.data ?? []).length === 0 ? (
            <p className="mt-3 text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">暂无审计记录。</p>
          ) : (
            <ul className="mt-3 space-y-2 text-[14px]">
              {(recentAudit.data ?? []).map((log) => (
                <li key={log.id} className="flex flex-wrap justify-between gap-2">
                  <span>{auditActionLabel(log.action)}</span>
                  <span className="text-[#6e6e73] dark:text-[#b8b8c0]">{formatDateTime(log.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </PageShell>
  );
}
