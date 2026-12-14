/**
 * Pure aggregation helpers for the /admin dashboard.
 * All numbers come from real database rows/counts loaded server-side;
 * nothing here fabricates data. Kept pure so unit tests can cover the
 * statistics logic without a database.
 */

export interface DashboardProfile {
  id: string;
  email: string;
  role: string;
  status: string;
  created_at: string;
}

export interface DashboardMailbox {
  user_id: string;
  provider: string;
  email_address: string;
  connection_status: string;
  is_default: boolean;
  last_verified_at: string | null;
  created_at?: string;
}

export interface UserOverview {
  total: number;
  invited: number;
  disabled: number;
  active: number;
}

export function summarizeUsers(profiles: DashboardProfile[]): UserOverview {
  return {
    total: profiles.length,
    invited: profiles.filter((p) => p.status === "INVITED").length,
    disabled: profiles.filter((p) => p.status === "DISABLED").length,
    active: profiles.filter((p) => p.status === "ACTIVE").length,
  };
}

export interface MailboxRow {
  user: DashboardProfile;
  accounts: DashboardMailbox[];
  defaultAccount: DashboardMailbox | null;
  connected: boolean;
}

/** Join every user with their mailbox accounts; default sender first. */
export function mailboxRows(
  profiles: DashboardProfile[],
  accounts: DashboardMailbox[],
): MailboxRow[] {
  const byUser = new Map<string, DashboardMailbox[]>();
  for (const account of accounts) {
    const list = byUser.get(account.user_id) ?? [];
    list.push(account);
    byUser.set(account.user_id, list);
  }
  return profiles.map((user) => {
    const mine = [...(byUser.get(user.id) ?? [])].sort(
      (a, b) => Number(b.is_default) - Number(a.is_default),
    );
    return {
      user,
      accounts: mine,
      defaultAccount: mine.find((a) => a.is_default) ?? null,
      connected: mine.some((a) => a.connection_status === "CONNECTED"),
    };
  });
}

export const QUEUE_STATUSES = ["QUEUED", "PROCESSING", "UNKNOWN", "FAILED"] as const;
export type QueueStatus = (typeof QUEUE_STATUSES)[number];

/** Normalise raw per-status counts (null from PostgREST means 0 here). */
export function queueCounts(
  raw: Partial<Record<QueueStatus, number | null>>,
): Record<QueueStatus, number> {
  return {
    QUEUED: raw.QUEUED ?? 0,
    PROCESSING: raw.PROCESSING ?? 0,
    UNKNOWN: raw.UNKNOWN ?? 0,
    FAILED: raw.FAILED ?? 0,
  };
}

/**
 * Start of "today" in Asia/Shanghai as an ISO instant, so 今日发送 / 今日 AI
 * 生成 follow the team's local day rather than UTC.
 */
export function startOfTodayShanghai(now: Date = new Date()): string {
  const shanghai = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  const startUtcMs =
    Date.UTC(shanghai.getUTCFullYear(), shanghai.getUTCMonth(), shanghai.getUTCDate()) -
    8 * 60 * 60 * 1000;
  return new Date(startUtcMs).toISOString();
}

export const CONNECTION_STATUS_LABELS: Record<string, string> = {
  CONNECTED: "已连接",
  REAUTH_REQUIRED: "授权失效，需重连",
  DISCONNECTED: "已断开",
  ERROR: "连接异常",
};

export const PROFILE_STATUS_LABELS: Record<string, string> = {
  INVITED: "已邀请（待激活）",
  ACTIVE: "正常",
  DISABLED: "已停用",
};
