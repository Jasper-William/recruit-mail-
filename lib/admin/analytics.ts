/**
 * Pure helpers for admin batch-1: trend series, failure distribution,
 * CSV export and filter parsing. Real rows in, aggregates out; no
 * fabricated data. Kept pure for unit tests.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Shanghai (UTC+8) calendar-day key YYYY-MM-DD for an ISO instant. */
export function shanghaiDayKey(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  return new Date(t + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export interface TrendPoint {
  day: string;
  label: string;
  sent: number;
  ai: number;
}

/** Last `days` Shanghai days ending today, zero-filled, oldest first. */
export function dailyTrend(
  sentAt: string[],
  aiAt: string[],
  days: 7 | 30,
  now: Date = new Date(),
): TrendPoint[] {
  const todayKey = shanghaiDayKey(now.toISOString());
  const todayMs = Date.parse(`${todayKey}T00:00:00Z`);
  const sentByDay = new Map<string, number>();
  for (const iso of sentAt) {
    const k = shanghaiDayKey(iso);
    if (k) sentByDay.set(k, (sentByDay.get(k) ?? 0) + 1);
  }
  const aiByDay = new Map<string, number>();
  for (const iso of aiAt) {
    const k = shanghaiDayKey(iso);
    if (k) aiByDay.set(k, (aiByDay.get(k) ?? 0) + 1);
  }
  const points: TrendPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(todayMs - i * DAY_MS).toISOString().slice(0, 10);
    points.push({
      day,
      label: day.slice(5).replace("-", "/"),
      sent: sentByDay.get(day) ?? 0,
      ai: aiByDay.get(day) ?? 0,
    });
  }
  return points;
}

/** ISO instant of Shanghai midnight `days-1` days ago (trend window start). */
export function trendWindowStart(days: 7 | 30, now: Date = new Date()): string {
  const todayKey = shanghaiDayKey(now.toISOString());
  const startMs = Date.parse(`${todayKey}T00:00:00Z`) - (days - 1) * DAY_MS - 8 * 60 * 60 * 1000;
  return new Date(startMs).toISOString();
}

export interface FailureSlice {
  code: string;
  count: number;
  percent: number;
}

/** Error-code distribution over FAILED/UNKNOWN rows, desc, top `limit`. */
export function failureDistribution(
  codes: Array<string | null>,
  limit = 8,
): { total: number; slices: FailureSlice[] } {
  const byCode = new Map<string, number>();
  for (const raw of codes) {
    const code = raw && raw.trim() ? raw : "UNKNOWN_CODE";
    byCode.set(code, (byCode.get(code) ?? 0) + 1);
  }
  const total = codes.length;
  const slices = [...byCode.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([code, count]) => ({
      code,
      count,
      percent: total === 0 ? 0 : Math.round((count / total) * 1000) / 10,
    }));
  return { total, slices };
}

export function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  // Neutralise spreadsheet formula injection from user-controlled text.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** CSV with UTF-8 BOM so Excel opens Chinese text correctly. */
export function buildCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(csvCell).join(","));
  return `﻿${lines.join("\r\n")}\r\n`;
}

export const MESSAGE_STATUSES = [
  "ACCEPTED",
  "FAILED",
  "UNKNOWN",
  "QUEUED",
  "PROCESSING",
  "CANCELLED",
] as const;

export interface HistoryFilters {
  userId: string;
  status: string;
  search: string;
  dateFrom: string;
  dateTo: string;
  page: number;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Whitelist-parse admin history filters from query params. */
export function parseHistoryFilters(
  params: Record<string, string | string[] | undefined>,
): HistoryFilters {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] ?? "" : v ?? "");
  const userId = one(params.userId);
  const status = one(params.status);
  const dateFrom = one(params.dateFrom);
  const dateTo = one(params.dateTo);
  const page = Number.parseInt(one(params.page), 10);
  return {
    userId: UUID_RE.test(userId) ? userId : "",
    status: (MESSAGE_STATUSES as readonly string[]).includes(status) ? status : "",
    search: one(params.search).trim().slice(0, 120).replace(/[%_\\]/g, ""),
    dateFrom: DATE_RE.test(dateFrom) ? dateFrom : "",
    dateTo: DATE_RE.test(dateTo) ? dateTo : "",
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 10000) : 1,
  };
}

/** Shanghai day bounds as ISO instants for date filters. */
export function dayBounds(dateFrom: string, dateTo: string): { from?: string; to?: string } {
  const out: { from?: string; to?: string } = {};
  if (DATE_RE.test(dateFrom))
    out.from = new Date(Date.parse(`${dateFrom}T00:00:00Z`) - 8 * 60 * 60 * 1000).toISOString();
  if (DATE_RE.test(dateTo))
    out.to = new Date(Date.parse(`${dateTo}T00:00:00Z`) + DAY_MS - 8 * 60 * 60 * 1000).toISOString();
  return out;
}

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  USER_INVITED: "邀请用户",
  USER_CREATED: "创建用户",
  V2_ACCOUNT_CREATED: "创建用户名账号",
  V2_ACCOUNTS_BATCH_CREATED: "批量创建用户名账号",
  USER_INVITE_RESENT: "重发邀请",
  USER_INVITE_LINK_GENERATED: "生成邀请链接",
  USER_ACTIVATED: "用户激活",
  USER_DISABLED: "停用用户",
  USER_RESTORED: "恢复用户",
  USER_STATUS_CHANGED: "变更用户状态",
  ADMIN_VIEWED_HISTORY: "管理员查看全局历史",
  EMAIL_ACCOUNT_CONNECTED: "连接邮箱",
  EMAIL_ACCOUNT_DISCONNECTED: "断开邮箱",
  CAMPAIGN_CREATED: "创建批量任务",
  CAMPAIGN_STARTED: "开始批量发送",
  CAMPAIGN_CANCELLED: "取消批量任务",
  USERS_BULK_INVITED: "批量邀请用户",
  SETTINGS_UPDATED: "更新发送限额",
  SUPPRESSION_ADDED: "加入勿扰名单",
  SUPPRESSION_REMOVED: "移出勿扰名单",
  ANNOUNCEMENT_CREATED: "发布公告",
  ANNOUNCEMENT_ENABLED: "启用公告",
  ANNOUNCEMENT_DISABLED: "停用公告",
  ANNOUNCEMENT_DELETED: "删除公告",
  ADMIN_CAMPAIGN_CANCELLED: "管理员取消批量任务",
  ADMIN_CAMPAIGN_RETRIED: "管理员重试失败邮件",
  ADMIN_DATA_EXPORTED: "导出数据备份",
  PROFILE_NAME_CHANGED: "修改显示名字",
  PROFILE_AVATAR_CHANGED: "更换头像",
  PROFILE_AVATAR_REMOVED: "移除头像",
  PASSWORD_CHANGED: "修改密码",
};

export function auditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action;
}
