import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { ApiError } from "@/lib/utils/api";

function isPrivateIp(ip: string): boolean {
  if (ip === "::1" || ip.startsWith("fe80:") || ip.startsWith("fc") || ip.startsWith("fd")) return true;
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some(Number.isNaN)) return true; // fail closed
  const [a, b] = parts;
  return (
    a === 10 || a === 127 || a === 0 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254) || // link-local incl. cloud metadata 169.254.169.254
    a >= 224
  );
}

/** Block SMTP hosts that resolve to private/loopback/metadata addresses (SSRF guard). */
export async function assertPublicSmtpHost(host: string, port: number) {
  if (![25, 465, 587, 2525].includes(port))
    throw new ApiError(400, "SMTP_PORT_NOT_ALLOWED", "仅支持常用 SMTP 端口 25 / 465 / 587 / 2525");
  const normalized = host.trim().toLowerCase();
  if (normalized === "localhost" || normalized.endsWith(".local") || normalized.endsWith(".internal"))
    throw new ApiError(400, "SMTP_HOST_NOT_ALLOWED", "不允许连接内网 SMTP 服务器");
  const addresses = isIP(normalized)
    ? [{ address: normalized }]
    : await lookup(normalized, { all: true }).catch(() => {
        throw new ApiError(400, "SMTP_HOST_UNRESOLVED", "无法解析 SMTP 服务器地址");
      });
  if (addresses.length === 0 || addresses.some((a) => isPrivateIp(a.address)))
    throw new ApiError(400, "SMTP_HOST_NOT_ALLOWED", "不允许连接内网 SMTP 服务器");
}
