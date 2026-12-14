/**
 * Chinese display labels for existing email/campaign statuses.
 * Presentation only — no tracking fields, ACCEPTED never means delivered.
 */
export const MESSAGE_STATUS_LABELS: Record<string, string> = {
  PENDING: "等待处理",
  QUEUED: "已排队",
  PROCESSING: "发送中",
  ACCEPTED: "服务商已接受",
  FAILED: "发送失败",
  CANCELLED: "已取消",
  UNKNOWN: "结果不确定，需人工检查",
};

export const CAMPAIGN_STATUS_LABELS: Record<string, string> = {
  DRAFT: "草稿",
  QUEUED: "已排队",
  PROCESSING: "发送中",
  COMPLETED: "已完成",
  PARTIALLY_FAILED: "部分失败",
  FAILED: "发送失败",
  CANCEL_REQUESTED: "正在取消",
  CANCELLED: "已取消",
};

export const SENDING_TYPE_LABELS: Record<string, string> = {
  MANUAL: "单独发送",
  AI_ASSISTED: "AI 生成后发送",
  BULK: "批量发送",
};

/** Friendly hints for known error codes; raw message is still shown. */
export const ERROR_CODE_HINTS: Record<string, string> = {
  PROVIDER_RATE_LIMITED: "发件服务商限流，系统会自动延后重试",
  WORKER_LEASE_EXPIRED: "发送过程被中断，结果不确定，请人工确认后再决定是否重发",
  REAUTH_REQUIRED: "发件邮箱授权已失效，请重新连接邮箱",
  OAUTH_REAUTH_REQUIRED: "发件邮箱授权已失效，请重新连接邮箱",
  EMAIL_NOT_CONNECTED: "发件邮箱未连接或授权失效，请重新连接邮箱",
  PROVIDER_REJECTED: "服务商拒绝了这封邮件，请检查收件人地址与邮箱状态",
  SMTP_REJECTED: "SMTP 服务器拒绝了这封邮件，请检查收件人地址与邮箱状态",
  PROVIDER_UNKNOWN: "服务商未返回明确结果，请人工确认后再决定是否重发",
  SMTP_UNKNOWN: "SMTP 服务器未返回明确结果，请人工确认后再决定是否重发",
  SMTP_CONNECT_FAILED: "无法连接 SMTP 服务器，请检查邮箱配置",
  SEND_FAILED: "发送失败",
};

export function messageStatusLabel(status: string): string {
  return MESSAGE_STATUS_LABELS[status] ?? status;
}

export function campaignStatusLabel(status: string): string {
  return CAMPAIGN_STATUS_LABELS[status] ?? status;
}

export function sendingTypeLabel(type: string): string {
  return SENDING_TYPE_LABELS[type] ?? type;
}

export function errorHint(errorCode: string | null | undefined): string | null {
  if (!errorCode) return null;
  return ERROR_CODE_HINTS[errorCode] ?? null;
}

/** Format an ISO timestamp for display; invalid/missing values show an em dash. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("zh-CN", { hour12: false });
}

export const PROVIDER_LABELS: Record<string, string> = {
  GMAIL: "Gmail",
  OUTLOOK: "Outlook",
  SMTP: "SMTP 邮箱",
};
export function providerLabel(provider: string | null | undefined): string {
  return (provider && PROVIDER_LABELS[provider]) || "邮箱";
}

export const CANDIDATE_SOURCE_LABELS: Record<string, string> = {
  MANUAL: "手动添加",
  AI_SEARCH: "AI 寻访",
  EMAIL_CONTACT_IMPORT: "邮件联系人导入",
};
export function candidateSourceLabel(source: string | null | undefined): string {
  return (source && CANDIDATE_SOURCE_LABELS[source]) || "其他来源";
}
