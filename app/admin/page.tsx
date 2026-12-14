import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";
import { requirePageAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { env } from "@/lib/utils/env";
import {
  CONNECTION_STATUS_LABELS,
  PROFILE_STATUS_LABELS,
  mailboxRows,
  queueCounts,
  startOfTodayShanghai,
  summarizeUsers,
  type DashboardMailbox,
  type DashboardProfile,
} from "@/lib/admin/dashboard";
import { errorHint, formatDateTime, messageStatusLabel, providerLabel } from "@/lib/email/labels";
import { InviteActions } from "./InviteActions";
import { AdminNav } from "./AdminNav";
import {
  auditActionLabel,
  dailyTrend,
  failureDistribution,
  trendWindowStart,
} from "@/lib/admin/analytics";
import {
  ACTIVITY_ACTIONS,
  anomalyAlerts,
  mailboxHealth,
} from "@/lib/admin/operations";

export const dynamic = "force-dynamic";

/**
 * Admin dashboard home (owner-approved restrained scope, no complex BI /
 * tracking). Admin-only via requirePageAdmin; every number is a real
 * database count loaded server-side in parallel. ACCEPTED means the
 * provider accepted the mail, not that it was delivered.
 */
export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePageAdmin();
  const daysParam = (await searchParams).days;
  const trendDays: 7 | 30 = daysParam === "30" ? 30 : 7;
  const trendStart = trendWindowStart(trendDays);
  const admin = supabaseAdmin();
  const todayStart = startOfTodayShanghai();

  const countOf = (query: PromiseLike<{ count: number | null }>) =>
    query.then((r) => r.count ?? 0);

  const [
    profilesResult,
    mailboxesResult,
    sentToday,
    sentTotal,
    failedTotal,
    queued,
    processing,
    unknown,
    queueFailed,
    anomaliesResult,
    aiToday,
    aiTotal,
    trendSentResult,
    trendAiResult,
    failureCodesResult,
    failedToday,
    failedYesterday,
    activityResult,
  ] = await Promise.all([
    admin
      .from("profiles")
      .select("id,email,role,status,created_at")
      .order("created_at", { ascending: true }),
    admin
      .from("email_accounts")
      .select("user_id,provider,email_address,connection_status,is_default,last_verified_at,created_at")
      .order("created_at", { ascending: true }),
    countOf(
      admin.from("email_messages").select("id", { count: "exact", head: true })
        .eq("status", "ACCEPTED").gte("sent_at", todayStart),
    ),
    countOf(
      admin.from("email_messages").select("id", { count: "exact", head: true })
        .eq("status", "ACCEPTED"),
    ),
    countOf(
      admin.from("email_messages").select("id", { count: "exact", head: true })
        .eq("status", "FAILED"),
    ),
    countOf(
      admin.from("email_recipients").select("id", { count: "exact", head: true })
        .eq("status", "QUEUED"),
    ),
    countOf(
      admin.from("email_recipients").select("id", { count: "exact", head: true })
        .eq("status", "PROCESSING"),
    ),
    countOf(
      admin.from("email_recipients").select("id", { count: "exact", head: true })
        .eq("status", "UNKNOWN"),
    ),
    countOf(
      admin.from("email_recipients").select("id", { count: "exact", head: true })
        .eq("status", "FAILED"),
    ),
    admin
      .from("email_recipients")
      .select("id,recipient_email,status,attempt_count,last_error_code,last_error_message,updated_at")
      .in("status", ["FAILED", "UNKNOWN"])
      .order("updated_at", { ascending: false })
      .limit(5),
    countOf(
      admin.from("ai_generation_events").select("id", { count: "exact", head: true })
        .gte("created_at", todayStart),
    ),
    countOf(
      admin.from("ai_generation_events").select("id", { count: "exact", head: true }),
    ),
    admin.from("email_messages").select("sent_at,created_at")
      .eq("status", "ACCEPTED").gte("created_at", trendStart).limit(10000),
    admin.from("ai_generation_events").select("created_at")
      .gte("created_at", trendStart).limit(10000),
    admin.from("email_messages").select("error_code")
      .in("status", ["FAILED", "UNKNOWN"]).limit(5000),
    countOf(
      admin.from("email_messages").select("id", { count: "exact", head: true })
        .eq("status", "FAILED").gte("created_at", todayStart),
    ),
    countOf(
      admin.from("email_messages").select("id", { count: "exact", head: true })
        .eq("status", "FAILED")
        .gte("created_at", new Date(new Date(todayStart).getTime() - 24 * 60 * 60 * 1000).toISOString())
        .lt("created_at", todayStart),
    ),
    admin.from("audit_logs")
      .select("id,actor_user_id,action,target_id,created_at")
      .in("action", [...ACTIVITY_ACTIONS])
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const profiles = (profilesResult.data ?? []) as DashboardProfile[];
  const mailboxes = (mailboxesResult.data ?? []) as DashboardMailbox[];
  const overview = summarizeUsers(profiles);
  const rows = mailboxRows(profiles, mailboxes);
  const invited = profiles.filter((p) => p.status === "INVITED");
  const queue = queueCounts({
    QUEUED: queued,
    PROCESSING: processing,
    UNKNOWN: unknown,
    FAILED: queueFailed,
  });
  const anomalies = anomaliesResult.data ?? [];
  const trend = dailyTrend(
    (trendSentResult.data ?? []).map((r) => r.sent_at ?? r.created_at),
    (trendAiResult.data ?? []).map((r) => r.created_at),
    trendDays,
  );
  const trendMax = Math.max(1, ...trend.flatMap((t) => [t.sent, t.ai]));
  const failures = failureDistribution(
    (failureCodesResult.data ?? []).map((r) => r.error_code),
  );
  const health = mailboxHealth(
    profiles,
    mailboxes.map((m) => ({ ...m, created_at: m.created_at ?? "" })),
  );
  const alerts = anomalyAlerts({
    failedToday,
    failedYesterday,
    unknownCount: unknown,
    reauthCount: mailboxes.filter((m) => m.connection_status !== "CONNECTED").length,
  });
  const emailById = new Map(profiles.map((p) => [p.id, p.email]));
  const activity = activityResult.data ?? [];

  const stats: Array<{ label: string; value: number }> = [
    { label: "总用户", value: overview.total },
    { label: "待激活", value: overview.invited },
    { label: "已禁用", value: overview.disabled },
    { label: "今日发送", value: sentToday },
    { label: "累计发送", value: sentTotal },
    { label: "失败数", value: failedTotal },
  ];

  const systemStatus: Array<{ label: string; ok: boolean }> = [
    { label: "Supabase", ok: env.isSupabaseConfigured() && env.isServiceRoleConfigured() },
    { label: "DeepSeek", ok: Boolean(process.env.DEEPSEEK_API_KEY) },
    { label: "Google / Gmail", ok: Boolean(process.env.GOOGLE_CLIENT_ID) },
  ];

  return (
    <PageShell title="管理后台" description="用户、邮箱、邀请、队列与 AI 用量一览。仅管理员可见。">
      <div className="space-y-6">
        <AdminNav active="/admin" />

        <section className="glass rounded-[36px] px-7 py-9 sm:px-10" aria-label="概览">
          <h2 className="text-[19px] font-semibold">概览</h2>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {stats.map((stat) => (
              <div key={stat.label} className="glass-soft rounded-3xl px-5 py-4 text-center">
                <div className="text-[28px] font-semibold leading-none">{stat.value}</div>
                <div className="mt-2 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">{stat.label}</div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
            发送数按「服务商已接受」统计，不代表已送达对方邮箱。
          </p>
        </section>


        <section className="glass rounded-[36px] px-7 py-9 sm:px-10" aria-label="发送与 AI 趋势">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[19px] font-semibold">发送与 AI 趋势</h2>
            <div className="flex gap-2 text-[14px]">
              <Link className={trendDays === 7 ? "btn-primary !px-4 !py-1.5" : "btn-ghost !px-4 !py-1.5"} href="/admin?days=7">近 7 天</Link>
              <Link className={trendDays === 30 ? "btn-primary !px-4 !py-1.5" : "btn-ghost !px-4 !py-1.5"} href="/admin?days=30">近 30 天</Link>
            </div>
          </div>
          <div className="mt-4 flex gap-5 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
            <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-[#5b7fa6]" />发送（服务商已接受）</span>
            <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-[#d99a4e]" />AI 生成</span>
          </div>
          <div className="mt-5 flex h-40 items-end gap-1" role="img" aria-label={`近 ${trendDays} 天发送与 AI 生成趋势`}>
            {trend.map((point) => (
              <div key={point.day} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`${point.day} 发送 ${point.sent} · AI ${point.ai}`}>
                <div className="flex h-32 w-full items-end justify-center gap-0.5">
                  <div className="w-2 rounded-t bg-[#5b7fa6] sm:w-3" style={{ height: `${Math.max(point.sent ? 6 : 0, (point.sent / trendMax) * 100)}%` }} />
                  <div className="w-2 rounded-t bg-[#d99a4e] sm:w-3" style={{ height: `${Math.max(point.ai ? 6 : 0, (point.ai / trendMax) * 100)}%` }} />
                </div>
                {(trendDays === 7 || point.day.endsWith("-01") || point === trend[trend.length - 1]) && (
                  <span className="text-[10px] text-[#6e6e73] dark:text-[#b8b8c0]">{point.label}</span>
                )}
              </div>
            ))}
          </div>
          <h3 className="mt-7 text-[16px] font-semibold">失败原因分析</h3>
          {failures.total === 0 ? (
            <p className="mt-3 text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">暂无失败或结果不确定的发送。</p>
          ) : (
            <ul className="mt-4 space-y-3 text-[14px]">
              {failures.slices.map((slice) => (
                <li key={slice.code}>
                  <div className="flex flex-wrap justify-between gap-2">
                    <span>{errorHint(slice.code) ?? slice.code}</span>
                    <span className="text-[#6e6e73] dark:text-[#b8b8c0]">{slice.count} 次 · {slice.percent}%</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/70 dark:bg-white/10">
                    <div className="h-full rounded-full bg-[#c26d5c]" style={{ width: `${slice.percent}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="glass rounded-[36px] px-7 py-9 sm:px-10" aria-label="邮箱连接状态">
          <h2 className="text-[19px] font-semibold">邮箱连接状态</h2>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[14px]">
              <thead>
                <tr className="border-b border-[#d8dce6] dark:border-white/15 text-[#6e6e73] dark:text-[#b8b8c0]">
                  <th className="py-3 pr-4 font-medium">用户</th>
                  <th className="py-3 pr-4 font-medium">账号状态</th>
                  <th className="py-3 pr-4 font-medium">发件邮箱</th>
                  <th className="py-3 font-medium">连接状态</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ user, accounts, defaultAccount }) => (
                  <tr key={user.id} className="border-b border-white/70 dark:border-white/15 align-top">
                    <td className="py-3.5 pr-4"><Link className="underline" href={`/admin/users/${user.id}`}>{user.email}</Link></td>
                    <td className="py-3.5 pr-4">{PROFILE_STATUS_LABELS[user.status] ?? user.status}</td>
                    <td className="py-3.5 pr-4">
                      {accounts.length === 0 ? (
                        <span className="text-[#6e6e73] dark:text-[#b8b8c0]">未连接邮箱</span>
                      ) : (
                        accounts.map((account) => (
                          <span key={`${account.provider}-${account.email_address}`} className="block">
                            {account.email_address}
                            <span className="text-[#6e6e73] dark:text-[#b8b8c0]">（{providerLabel(account.provider)}）</span>
                            {defaultAccount?.email_address === account.email_address && account.is_default && (
                              <span className="ml-2 rounded-full bg-white/80 dark:bg-white/10 px-2 py-0.5 text-[12px] font-medium">默认发件箱</span>
                            )}
                          </span>
                        ))
                      )}
                    </td>
                    <td className="py-3.5">
                      {accounts.length === 0 ? (
                        <span className="text-[#6e6e73] dark:text-[#b8b8c0]">—</span>
                      ) : (
                        accounts.map((account) => (
                          <span key={`${account.provider}-${account.email_address}-status`} className="block">
                            {CONNECTION_STATUS_LABELS[account.connection_status] ?? account.connection_status}
                          </span>
                        ))
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <p className="py-10 text-center text-[#6e6e73] dark:text-[#b8b8c0]">暂无用户。</p>}
          </div>
        </section>

        <section className="glass rounded-[36px] px-7 py-9 sm:px-10" aria-label="邀请状态">
          <h2 className="text-[19px] font-semibold">邀请状态</h2>
          {invited.length === 0 ? (
            <p className="mt-5 text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">
              没有待激活用户。需要邀请新同事时，去
              <Link className="mx-1 font-medium text-[#1d1d1f] dark:text-[#f5f5f7] underline" href="/admin/users">用户管理</Link>
              创建并邀请。
            </p>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[14px]">
                <thead>
                  <tr className="border-b border-[#d8dce6] dark:border-white/15 text-[#6e6e73] dark:text-[#b8b8c0]">
                    <th className="py-3 pr-4 font-medium">待激活用户</th>
                    <th className="py-3 pr-4 font-medium">邀请时间</th>
                    <th className="py-3 font-medium">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {invited.map((user) => (
                    <tr key={user.id} className="border-b border-white/70 dark:border-white/15 align-top">
                      <td className="py-3.5 pr-4"><Link className="underline" href={`/admin/users/${user.id}`}>{user.email}</Link></td>
                      <td className="py-3.5 pr-4 whitespace-nowrap">{formatDateTime(user.created_at)}</td>
                      <td className="py-3.5">
                        <InviteActions userId={user.id} email={user.email} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-4 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
            邀请邮件没收到时，可复制邀请链接通过微信等渠道发给同事；链接有有效期，请勿转发给他人。
          </p>
        </section>

        <section className="glass rounded-[36px] px-7 py-9 sm:px-10" aria-label="队列状态">
          <h2 className="text-[19px] font-semibold">队列状态</h2>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                ["已排队", queue.QUEUED],
                ["发送中", queue.PROCESSING],
                ["结果不确定", queue.UNKNOWN],
                ["发送失败", queue.FAILED],
              ] as Array<[string, number]>
            ).map(([label, value]) => (
              <div key={label} className="glass-soft rounded-3xl px-5 py-4 text-center">
                <div className="text-[28px] font-semibold leading-none">{value}</div>
                <div className="mt-2 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">{label}</div>
              </div>
            ))}
          </div>
          <h3 className="mt-7 text-[16px] font-semibold">最近异常</h3>
          {anomalies.length === 0 ? (
            <p className="mt-3 text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">暂无失败或结果不确定的发送。</p>
          ) : (
            <ul className="mt-3 space-y-3 text-[14px]">
              {anomalies.map((item) => (
                <li key={item.id} className="glass-soft rounded-3xl px-5 py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium">{item.recipient_email}</span>
                    <span className="text-[#6e6e73] dark:text-[#b8b8c0]">{formatDateTime(item.updated_at)}</span>
                  </div>
                  <div className="mt-1.5 text-[#3a3a3f] dark:text-[#e8e8ec]">
                    {messageStatusLabel(item.status)} · 已尝试 {item.attempt_count} 次
                  </div>
                  {(errorHint(item.last_error_code) || item.last_error_message) && (
                    <div className="mt-1 text-[#6e6e73] dark:text-[#b8b8c0]">
                      {errorHint(item.last_error_code) ?? item.last_error_message}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
            「结果不确定」不会自动重发，请人工确认对方是否收到后再决定。
          </p>
        </section>

        <section className="glass rounded-[36px] px-7 py-9 sm:px-10" aria-label="异常提醒与最近活动">
          <h2 className="text-[19px] font-semibold">异常提醒</h2>
          {alerts.length === 0 ? (
            <p className="mt-3 text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">暂无异常，一切正常。</p>
          ) : (
            <ul className="mt-4 space-y-3 text-[14px]">
              {alerts.map((alert) => (
                <li key={alert.text} className="glass-soft rounded-3xl px-5 py-4">
                  <span className={alert.level === "warn" ? "font-medium text-[#b3261e] dark:text-[#ff9d94]" : "font-medium text-[#3a3a3f] dark:text-[#e8e8ec]"}>
                    {alert.level === "warn" ? "需处理" : "提示"}
                  </span>
                  <span className="ml-2">{alert.text}</span>
                </li>
              ))}
            </ul>
          )}
          <h3 className="mt-7 text-[16px] font-semibold">邮箱健康巡检</h3>
          {health.length === 0 ? (
            <p className="mt-3 text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">所有已激活用户的发件邮箱均正常。</p>
          ) : (
            <ul className="mt-3 space-y-3 text-[14px]">
              {health.map((item, index) => (
                <li key={`${item.userEmail}-${item.mailboxEmail ?? "none"}-${index}`} className="glass-soft rounded-3xl px-5 py-4">
                  <span className="font-medium">{item.userEmail}</span>
                  {item.mailboxEmail && (
                    <span className="text-[#6e6e73] dark:text-[#b8b8c0]"> · {item.mailboxEmail}（{providerLabel(item.provider)}）</span>
                  )}
                  <span className="mt-1 block text-[#3a3a3f] dark:text-[#e8e8ec]">{item.note}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
            过期提醒按邮箱连接时间推断（Google 测试状态授权约 7 天），不是服务商返回的准确到期时间。
          </p>
          <h3 className="mt-7 text-[16px] font-semibold">最近账号活动</h3>
          <p className="mt-2 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
            系统没有独立登录记录表，这里展示审计日志中的激活、邀请与邮箱连接等真实事件，不编造登录记录。
          </p>
          {activity.length === 0 ? (
            <p className="mt-3 text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">暂无账号活动记录。</p>
          ) : (
            <ul className="mt-3 space-y-2 text-[14px]">
              {activity.map((log) => (
                <li key={log.id} className="flex flex-wrap justify-between gap-2 border-b border-white/70 dark:border-white/15 py-2">
                  <span>
                    {auditActionLabel(log.action)}
                    <span className="text-[#6e6e73] dark:text-[#b8b8c0]">
                      {" · "}
                      {log.target_id && emailById.get(log.target_id)
                        ? emailById.get(log.target_id)
                        : log.actor_user_id
                          ? emailById.get(log.actor_user_id) ?? "系统"
                          : "系统"}
                    </span>
                  </span>
                  <span className="text-[#6e6e73] dark:text-[#b8b8c0]">{formatDateTime(log.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="glass rounded-[36px] px-7 py-9 sm:px-10" aria-label="AI 用量与系统状态">
          <h2 className="text-[19px] font-semibold">AI 用量</h2>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="glass-soft rounded-3xl px-5 py-4 text-center">
              <div className="text-[28px] font-semibold leading-none">{aiToday}</div>
              <div className="mt-2 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">今日生成次数</div>
            </div>
            <div className="glass-soft rounded-3xl px-5 py-4 text-center">
              <div className="text-[28px] font-semibold leading-none">{aiTotal}</div>
              <div className="mt-2 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">累计生成次数</div>
            </div>
          </div>
          <h3 className="mt-7 text-[16px] font-semibold">系统状态</h3>
          <ul className="mt-3 space-y-2 text-[15px]">
            {systemStatus.map((item) => (
              <li key={item.label} className="flex items-center justify-between">
                <span>{item.label}</span>
                <span className={item.ok ? "font-medium text-[#3f6d4e] dark:text-[#93d3a8]" : "font-medium text-[#b3261e] dark:text-[#ff9d94]"}>
                  {item.ok ? "已配置" : "未配置"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </PageShell>
  );
}
