/**
 * Pure helpers for admin batch-3: queue campaign aggregation, mailbox
 * health inference, anomaly alerts and data-export row building.
 * Real rows in, aggregates out; nothing is fabricated. Expiry warnings
 * are inferences from connection time + status and are labelled as such
 * in the UI (the product stores no OAuth refresh-token expiry).
 */

export const RECIPIENT_STATUSES = [
  "PENDING",
  "QUEUED",
  "PROCESSING",
  "ACCEPTED",
  "FAILED",
  "UNKNOWN",
  "CANCELLED",
] as const;
export type RecipientStatus = (typeof RECIPIENT_STATUSES)[number];

export type RecipientCounts = Record<RecipientStatus, number>;

/** Per-campaign recipient status counts from raw recipient rows. */
export function campaignRecipientCounts(
  rows: Array<{ campaign_id: string; status: string }>,
): Map<string, RecipientCounts> {
  const out = new Map<string, RecipientCounts>();
  for (const row of rows) {
    let counts = out.get(row.campaign_id);
    if (!counts) {
      counts = {
        PENDING: 0, QUEUED: 0, PROCESSING: 0, ACCEPTED: 0,
        FAILED: 0, UNKNOWN: 0, CANCELLED: 0,
      };
      out.set(row.campaign_id, counts);
    }
    if ((RECIPIENT_STATUSES as readonly string[]).includes(row.status)) {
      counts[row.status as RecipientStatus] += 1;
    }
  }
  return out;
}

export interface HealthProfile {
  id: string;
  email: string;
  status: string;
}

export interface HealthMailbox {
  user_id: string;
  provider: string;
  email_address: string;
  connection_status: string;
  created_at: string;
  last_verified_at: string | null;
}

export type MailboxHealthLevel = "ok" | "expiring" | "expired" | "unconnected";

export interface MailboxHealthItem {
  userEmail: string;
  mailboxEmail: string | null;
  provider: string | null;
  level: MailboxHealthLevel;
  note: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/**
 * Google OAuth in Testing status: refresh tokens expire after ~7 days.
 * We only know the account row's creation time, so this is an inference,
 * never a confirmed expiry.
 */
export const GOOGLE_TESTING_REFRESH_DAYS = 7;
export const EXPIRY_WARN_DAYS = 5;

/**
 * Mailbox health check. CONNECTED Gmail accounts older than
 * EXPIRY_WARN_DAYS are flagged as possibly expiring (Testing-status
 * refresh tokens last ~7 days); REAUTH_REQUIRED/ERROR/DISCONNECTED are
 * already broken; ACTIVE users without any mailbox are reminded.
 * SMTP has no OAuth expiry and is never flagged for age.
 */
export function mailboxHealth(
  profiles: HealthProfile[],
  mailboxes: HealthMailbox[],
  now: Date = new Date(),
): MailboxHealthItem[] {
  const items: MailboxHealthItem[] = [];
  const byUser = new Map<string, HealthMailbox[]>();
  for (const box of mailboxes) {
    const list = byUser.get(box.user_id) ?? [];
    list.push(box);
    byUser.set(box.user_id, list);
  }
  for (const user of profiles) {
    const mine = byUser.get(user.id) ?? [];
    if (mine.length === 0) {
      if (user.status === "ACTIVE") {
        items.push({
          userEmail: user.email,
          mailboxEmail: null,
          provider: null,
          level: "unconnected",
          note: "已激活但未连接发件邮箱，无法发送邮件",
        });
      }
      continue;
    }
    for (const box of mine) {
      if (box.connection_status !== "CONNECTED") {
        items.push({
          userEmail: user.email,
          mailboxEmail: box.email_address,
          provider: box.provider,
          level: "expired",
          note: "授权失效或连接异常，需用户重新连接邮箱",
        });
        continue;
      }
      if (box.provider === "GMAIL") {
        const ageDays = (now.getTime() - new Date(box.created_at).getTime()) / DAY_MS;
        if (Number.isFinite(ageDays) && ageDays >= GOOGLE_TESTING_REFRESH_DAYS) {
          items.push({
            userEmail: user.email,
            mailboxEmail: box.email_address,
            provider: box.provider,
            level: "expiring",
            note: `连接已 ${Math.floor(ageDays)} 天，Google 测试状态授权约 7 天过期，可能已失效（按连接时间推断）`,
          });
        } else if (Number.isFinite(ageDays) && ageDays >= EXPIRY_WARN_DAYS) {
          items.push({
            userEmail: user.email,
            mailboxEmail: box.email_address,
            provider: box.provider,
            level: "expiring",
            note: `连接已 ${Math.floor(ageDays)} 天，Google 测试状态授权约 7 天过期，即将到期（按连接时间推断）`,
          });
        }
      }
    }
  }
  const rank: Record<MailboxHealthLevel, number> = {
    expired: 0, expiring: 1, unconnected: 2, ok: 3,
  };
  return items.sort((a, b) => rank[a.level] - rank[b.level]);
}

export interface AnomalyInput {
  failedToday: number;
  failedYesterday: number;
  unknownCount: number;
  reauthCount: number;
}

export interface AnomalyAlert {
  level: "warn" | "info";
  text: string;
}

/** Simple, honest anomaly rules over real counts; no invented signals. */
export function anomalyAlerts(input: AnomalyInput): AnomalyAlert[] {
  const alerts: AnomalyAlert[] = [];
  if (input.unknownCount > 0) {
    alerts.push({
      level: "warn",
      text: `有 ${input.unknownCount} 封邮件结果不确定（UNKNOWN），不会自动重发，请人工确认对方是否收到`,
    });
  }
  if (input.failedToday >= 5 && input.failedToday > input.failedYesterday * 2) {
    alerts.push({
      level: "warn",
      text: `今日发送失败 ${input.failedToday} 次，明显高于昨日 ${input.failedYesterday} 次，请查看失败原因分析`,
    });
  } else if (input.failedToday > 0) {
    alerts.push({
      level: "info",
      text: `今日发送失败 ${input.failedToday} 次（昨日 ${input.failedYesterday} 次）`,
    });
  }
  if (input.reauthCount > 0) {
    alerts.push({
      level: "warn",
      text: `有 ${input.reauthCount} 个发件邮箱授权失效或连接异常，相关用户需重新连接`,
    });
  }
  return alerts;
}

/** Audit actions shown as recent account activity (no login table exists). */
export const ACTIVITY_ACTIONS = [
  "USER_ACTIVATED",
  "USER_INVITED",
  "USER_INVITE_RESENT",
  "USER_INVITE_LINK_GENERATED",
  "EMAIL_ACCOUNT_CONNECTED",
  "EMAIL_ACCOUNT_DISCONNECTED",
  "USER_DISABLED",
  "USER_RESTORED",
] as const;

export const EXPORT_KINDS = ["users", "history", "audit"] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];

export function parseExportKind(raw: string | null): ExportKind | null {
  return (EXPORT_KINDS as readonly string[]).includes(raw ?? "")
    ? (raw as ExportKind)
    : null;
}

export const EXPORT_LABELS: Record<ExportKind, string> = {
  users: "用户列表",
  history: "发送历史",
  audit: "审计日志",
};
