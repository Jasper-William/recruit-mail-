/**
 * CV Discovery pure logic (Phase 2): source gate, file magic checks,
 * scan state machine, download eligibility and 30-day retention.
 * No server-only imports, so client components can reuse the labels.
 *
 * Owner decisions encoded here:
 * - Original CV files are PDF/DOCX only, deleted after 30 days.
 * - Unscanned files are never downloadable; only CLEAN + unexpired +
 *   actually stored files may be downloaded.
 * - Login-wall platforms are never fetched (no bypassing access walls).
 */

export const CV_BUCKET = "candidate-cvs";
export const CV_RETENTION_DAYS = 30;
export const CV_MAX_BYTES = 10 * 1024 * 1024; // 10MB
export const CV_MAX_DOCX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024;

export type GateStatus = "ALLOWED" | "REVIEW" | "BLOCKED";
export type CvFileType = "PDF" | "DOCX" | "WEB" | "UNKNOWN";
export type CvScanStatus =
  | "PENDING" | "SCANNING" | "CLEAN" | "INFECTED" | "ERROR"
  | "NOT_CONFIGURED" | "QUARANTINED" | "EXPIRED" | "DELETED";

export interface SourceGate {
  status: GateStatus;
  reason: string;
  domain: string;
  fileType: CvFileType;
}

/** Platforms behind a login wall / restrictive terms: never fetch. */
export const LOGIN_WALL_DOMAINS = [
  "linkedin.com", "indeed.com", "glassdoor.com", "glassdoor.co.uk",
  "ziprecruiter.com", "monster.com", "wellfound.com",
  "zhaopin.com", "51job.com", "liepin.com", "zhipin.com",
  "maimai.cn", "kanzhun.com", "lagou.com",
  "facebook.com", "instagram.com", "x.com", "twitter.com",
  "weibo.com", "zhihu.com", "xiaohongshu.com",
] as const;

function isIpLiteral(host: string): boolean {
  const h = host.replace(/^\[|\]$/g, "");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return true;
  if (/^\d+$/.test(h)) return true; // decimal-encoded IP, e.g. 2130706433
  if (/^0x[0-9a-f]+$/i.test(h)) return true; // hex-encoded IP
  return h.includes(":"); // IPv6 literal
}

/** Parse an IPv6 address into 8 hextets, or null if unparseable. */
function parseIpv6(raw: string): number[] | null {
  let addr = raw;
  const v4 = addr.match(/^(.*:)(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (v4) {
    const o = v4[2].split(".").map(Number);
    if (o.some((n) => n > 255)) return null;
    addr = `${v4[1]}${((o[0] << 8) | o[1]).toString(16)}:${((o[2] << 8) | o[3]).toString(16)}`;
  }
  const halves = addr.split("::");
  if (halves.length > 2) return null;
  const parse = (part: string) =>
    part === "" ? [] : part.split(":").map((h) => (/^[0-9a-f]{1,4}$/.test(h) ? parseInt(h, 16) : NaN));
  const left = parse(halves[0]);
  const right = halves.length === 2 ? parse(halves[1]) : [];
  if ([...left, ...right].some((n) => Number.isNaN(n))) return null;
  if (halves.length === 1) return left.length === 8 ? left : null;
  if (left.length + right.length > 7) return null;
  return [...left, ...Array(8 - left.length - right.length).fill(0), ...right];
}

function isPrivateIpv4Parts(a: number, b: number): boolean {
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT 100.64/10
    (a === 169 && b === 254) || // link-local incl. cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0) || (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) || // benchmarking
    (a === 198 && b === 51) || (a === 203 && b === 0) || // TEST-NET
    a >= 224 // multicast + reserved + broadcast
  );
}

/** True for loopback/private/link-local/reserved addresses. Fail closed. */
export function isPrivateOrReservedIp(ip: string): boolean {
  const raw = ip.trim().toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  if (raw.includes(":")) {
    const h = parseIpv6(raw);
    if (!h) return true; // fail closed on anything unparseable
    const embeddedV4 = () => isPrivateIpv4Parts(h[6] >> 8, h[6] & 0xff);
    if (h.every((n) => n === 0)) return true; // :: unspecified
    if (h.slice(0, 7).every((n) => n === 0) && h[7] === 1) return true; // ::1
    // IPv4-mapped ::ffff:a.b.c.d (incl. hex form ::ffff:7f00:1)
    if (h.slice(0, 5).every((n) => n === 0) && h[5] === 0xffff) return embeddedV4();
    // NAT64 64:ff9b::/96 and 64:ff9b:1::/48 embed an IPv4 address
    if (h[0] === 0x64 && h[1] === 0xff9b) return embeddedV4();
    if (h[0] === 0x100 && h[1] === 0 && h[2] === 0 && h[3] === 0) return true; // 100::/64 discard
    if (h[0] === 0x2001 && h[1] === 0) return true; // Teredo 2001::/32
    if (h[0] === 0x2001 && h[1] === 0x2) return true; // benchmarking 2001:2::/48
    if (h[0] === 0x2001 && h[1] === 0xdb8) return true; // documentation
    if (h[0] === 0x2002) return isPrivateIpv4Parts(h[1] >> 8, h[1] & 0xff); // 6to4 embeds IPv4
    if (h[0] === 0x5f00) return true; // SRv6 SIDs 5f00::/16
    if ((h[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
    if ((h[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link local
    if ((h[0] & 0xff00) === 0xff00) return true; // multicast
    return false;
  }
  const parts = raw.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255))
    return true; // fail closed on anything unparseable
  return isPrivateIpv4Parts(parts[0], parts[1]);
}

export function fileTypeFromPath(pathname: string): CvFileType {
  const lower = pathname.toLowerCase();
  if (lower.endsWith(".pdf")) return "PDF";
  if (lower.endsWith(".docx")) return "DOCX";
  if (/\.(html?|php|aspx?|jsp|asp)$/.test(lower) || lower.endsWith("/")) return "WEB";
  return "UNKNOWN";
}

/**
 * Classify a search-result URL before any fetch is attempted.
 * ALLOWED: public https PDF/DOCX direct link.
 * REVIEW: web page or unknown extension — a human must confirm first,
 *         and the fetched bytes still have to pass magic checks.
 * BLOCKED: non-https, credentials in URL, localhost/private/IP literal,
 *          or a login-wall platform.
 */
export function evaluateSourceGate(rawUrl: string): SourceGate {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { status: "BLOCKED", reason: "链接无效，无法保存 CV", domain: "", fileType: "UNKNOWN" };
  }
  // Trailing dots (linkedin.com.) must not bypass domain checks.
  const domain = url.hostname.toLowerCase().replace(/\.+$/, "");
  const fileType = fileTypeFromPath(url.pathname);
  const blocked = (reason: string): SourceGate => ({ status: "BLOCKED", reason, domain, fileType });

  if (url.protocol !== "https:")
    return blocked("仅允许 https 来源，已拦截非加密链接");
  if (url.username || url.password)
    return blocked("链接包含账号信息，已拦截");
  if (url.port && url.port !== "443")
    return blocked("仅允许标准 https 端口，已拦截非标准端口链接");
  if (!domain || domain === "localhost" ||
      domain.endsWith(".local") || domain.endsWith(".internal") ||
      domain.endsWith(".lan") || domain.endsWith(".home.arpa") ||
      domain.endsWith(".onion") || domain.endsWith(".invalid") ||
      domain.endsWith(".test") || !domain.includes("."))
    return blocked("内网或本机地址，已拦截");
  if (isIpLiteral(domain))
    return blocked("不允许通过 IP 地址直连抓取，已拦截");
  if (LOGIN_WALL_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`)))
    return blocked("该平台有登录墙/抓取限制，不抓取；请人工打开后手动建档");

  if (fileType === "PDF" || fileType === "DOCX")
    return { status: "ALLOWED", reason: `公开 ${fileType} 直链，可保存原始 CV`, domain, fileType };
  if (fileType === "WEB")
    return { status: "REVIEW", reason: "这是网页而非 CV 文件，需人工确认后再尝试保存", domain, fileType };
  return { status: "REVIEW", reason: "文件类型未知，需人工确认后再尝试保存", domain, fileType };
}

export function gateLabel(status: GateStatus): string {
  return status === "ALLOWED" ? "可保存 CV" : status === "REVIEW" ? "需人工确认" : "不可抓取";
}

/** Content types accepted per file type; magic bytes remain decisive. */
export function isContentTypeAllowed(contentType: string, fileType: "PDF" | "DOCX"): boolean {
  const ct = contentType.split(";")[0].trim().toLowerCase();
  if (!ct || ct === "application/octet-stream" || ct === "binary/octet-stream") return true;
  if (fileType === "PDF") return ct === "application/pdf" || ct === "application/x-pdf";
  return (
    ct === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    ct === "application/zip" || ct === "application/x-zip-compressed"
  );
}

export function contentTypeFor(fileType: "PDF" | "DOCX"): string {
  return fileType === "PDF"
    ? "application/pdf"
    : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
}

function containsAscii(bytes: Uint8Array, needle: string): boolean {
  const n = new TextEncoder().encode(needle);
  outer: for (let i = 0; i + n.length <= bytes.length; i++) {
    for (let j = 0; j < n.length; j++) if (bytes[i + j] !== n[j]) continue outer;
    return true;
  }
  return false;
}

/** Sum of uncompressed entry sizes from a zip central directory, or null. */
export function zipUncompressedSizeBytes(bytes: Uint8Array): number | null {
  if (bytes.length < 22) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65536); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return null;
  const entries = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  let total = 0;
  for (let n = 0; n < entries; n++) {
    if (offset + 46 > bytes.length) return null;
    if (view.getUint32(offset, true) !== 0x02014b50) return null;
    total += view.getUint32(offset + 24, true);
    if (total > CV_MAX_DOCX_UNCOMPRESSED_BYTES) return total;
    offset += 46 + view.getUint16(offset + 28, true) +
      view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
  }
  return total;
}

export interface MagicCheck { ok: boolean; fileType: "PDF" | "DOCX" | null; reason: string }

/**
 * Verify actual bytes, never the extension alone.
 * PDF: %PDF- header near the start. DOCX: PK zip containing
 * word/document.xml + [Content_Types].xml, uncompressed size capped.
 */
export function verifyFileMagic(bytes: Uint8Array): MagicCheck {
  if (bytes.length === 0) return { ok: false, fileType: null, reason: "文件为空" };
  if (containsAscii(bytes.subarray(0, Math.min(bytes.length, 1024)), "%PDF-"))
    return { ok: true, fileType: "PDF", reason: "PDF 文件头校验通过" };
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b &&
      bytes[2] === 0x03 && bytes[3] === 0x04) {
    if (!containsAscii(bytes, "word/document.xml") ||
        !containsAscii(bytes, "[Content_Types].xml"))
      return { ok: false, fileType: null, reason: "压缩包不是标准 DOCX 文档" };
    const uncompressed = zipUncompressedSizeBytes(bytes);
    if (uncompressed === null)
      return { ok: false, fileType: null, reason: "DOCX 结构不完整" };
    if (uncompressed > CV_MAX_DOCX_UNCOMPRESSED_BYTES)
      return { ok: false, fileType: null, reason: "DOCX 解压后过大，已拦截" };
    return { ok: true, fileType: "DOCX", reason: "DOCX 结构校验通过" };
  }
  return { ok: false, fileType: null, reason: "文件内容不是 PDF 或 DOCX（魔数校验未通过）" };
}

/** Allowed scan-status transitions; anything else is a bug, not a state. */
export const SCAN_TRANSITIONS: Record<CvScanStatus, CvScanStatus[]> = {
  PENDING: ["SCANNING", "NOT_CONFIGURED", "ERROR", "EXPIRED", "DELETED"],
  SCANNING: ["CLEAN", "INFECTED", "ERROR", "NOT_CONFIGURED", "QUARANTINED", "EXPIRED", "DELETED"],
  NOT_CONFIGURED: ["SCANNING", "EXPIRED", "DELETED"],
  ERROR: ["SCANNING", "QUARANTINED", "EXPIRED", "DELETED"],
  INFECTED: ["QUARANTINED", "EXPIRED", "DELETED"],
  CLEAN: ["QUARANTINED", "EXPIRED", "DELETED"],
  QUARANTINED: ["EXPIRED", "DELETED"],
  EXPIRED: ["DELETED"],
  DELETED: [],
};

export function canTransitionScan(from: CvScanStatus, to: CvScanStatus): boolean {
  return SCAN_TRANSITIONS[from]?.includes(to) ?? false;
}

/** INFECTED/ERROR/QUARANTINED are quarantined: stored, never downloadable. */
export function isQuarantined(status: CvScanStatus): boolean {
  return status === "INFECTED" || status === "ERROR" || status === "QUARANTINED";
}

export function scanStatusLabel(status: CvScanStatus): string {
  switch (status) {
    case "PENDING": return "等待扫描";
    case "SCANNING": return "扫描中";
    case "CLEAN": return "扫描通过";
    case "INFECTED": return "已隔离（检出风险）";
    case "ERROR": return "已隔离（扫描异常）";
    case "NOT_CONFIGURED": return "未扫描（扫描服务未配置）";
    case "QUARANTINED": return "已隔离";
    case "EXPIRED": return "已过期";
    case "DELETED": return "已删除";
  }
}

export function cvExpiresAt(from: Date = new Date()): Date {
  return new Date(from.getTime() + CV_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

export function isCvExpired(expiresAt: string | Date, now: Date = new Date()): boolean {
  const t = expiresAt instanceof Date ? expiresAt.getTime() : Date.parse(expiresAt);
  return !Number.isFinite(t) || t <= now.getTime();
}

export interface DownloadCheck { ok: boolean; reason: string }

/** Only CLEAN + unexpired + actually stored files may be downloaded. */
export function canDownloadCv(
  cv: { scan_status: CvScanStatus; expires_at: string; storage_path: string | null },
  now: Date = new Date(),
): DownloadCheck {
  if (cv.scan_status === "DELETED") return { ok: false, reason: "CV 文件已删除（30 天保留期已过）" };
  if (cv.scan_status === "EXPIRED" || isCvExpired(cv.expires_at, now))
    return { ok: false, reason: "CV 文件已过期，等待清理删除" };
  if (!cv.storage_path) return { ok: false, reason: "CV 文件尚未保存到存储，不可下载" };
  if (cv.scan_status === "CLEAN") return { ok: true, reason: "扫描通过，可下载" };
  if (cv.scan_status === "NOT_CONFIGURED")
    return { ok: false, reason: "文件未扫描（扫描服务未配置），不可下载" };
  if (isQuarantined(cv.scan_status))
    return { ok: false, reason: "文件已被隔离，不可下载" };
  return { ok: false, reason: "文件尚未完成扫描，不可下载" };
}

/** Best-effort name from a search-result title; user input overrides it. */
export function inferCandidateName(title: string): string {
  const first = (title ?? "").split(/[|·•–—:：,，]/)[0]
    .replace(/\s*[-–—]\s*.*$/, "")
    .replace(/(resume|cv|profile|简历|个人主页|主页)/gi, " ")
    .replace(/\s+/g, " ").trim();
  if (!first || first.length > 60) return "未命名候选人（AI 寻访）";
  return first.slice(0, 120);
}

export function buildCandidateSummary(input: {
  title: string; url: string; snippet: string;
}): string {
  const parts = [
    `来源：AI 寻访（Exa）`,
    input.title ? `标题：${input.title}` : "",
    `来源链接：${input.url}`,
    input.snippet ? `摘要：${input.snippet}` : "",
  ].filter(Boolean);
  return parts.join("\n").slice(0, 4000);
}

/** Safe display filename derived from the source URL, extension enforced. */
export function safeCvFilename(sourceUrl: string, fileType: "PDF" | "DOCX"): string {
  const ext = fileType === "PDF" ? ".pdf" : ".docx";
  let base = "candidate-cv";
  try {
    const last = new URL(sourceUrl).pathname.split("/").filter(Boolean).pop() ?? "";
    const decoded = decodeURIComponent(last).replace(/\.(pdf|docx)$/i, "");
    const cleaned = decoded.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").trim().slice(0, 80);
    if (cleaned) base = cleaned;
  } catch { /* keep fallback */ }
  return `${base}${ext}`;
}

/** Private bucket path: org/candidate/uuid.ext (uuid supplied by caller). */
export function cvStoragePath(
  organizationId: string, candidateId: string, uuid: string, fileType: "PDF" | "DOCX",
): string {
  return `${organizationId}/${candidateId}/${uuid}${fileType === "PDF" ? ".pdf" : ".docx"}`;
}
