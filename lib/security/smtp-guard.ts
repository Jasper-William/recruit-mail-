import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { ApiError } from "@/lib/utils/api";
import { isPrivateOrReservedIp } from "@/lib/v2/cv";

/** Block SMTP hosts that resolve to private/loopback/metadata addresses (SSRF guard). */
export async function assertPublicSmtpHost(host: string, port: number) {
  if (![25, 465, 587, 2525].includes(port))
    throw new ApiError(400, "SMTP_PORT_NOT_ALLOWED", "仅支持常用 SMTP 端口 25 / 465 / 587 / 2525");
  // Trailing dots (localhost.) must not bypass the name checks below;
  // the resolved-address check is the authoritative backstop either way.
  const normalized = host.trim().toLowerCase().replace(/\.+$/, "");
  if (normalized === "localhost" || normalized.endsWith(".local") ||
      normalized.endsWith(".internal") || normalized.endsWith(".lan") ||
      normalized.endsWith(".home.arpa") || normalized.endsWith(".onion"))
    throw new ApiError(400, "SMTP_HOST_NOT_ALLOWED", "不允许连接内网 SMTP 服务器");
  const addresses = isIP(normalized)
    ? [{ address: normalized }]
    : await lookup(normalized, { all: true }).catch(() => {
        throw new ApiError(400, "SMTP_HOST_UNRESOLVED", "无法解析 SMTP 服务器地址");
      });
  if (addresses.length === 0 || addresses.some((a) => isPrivateOrReservedIp(a.address)))
    throw new ApiError(400, "SMTP_HOST_NOT_ALLOWED", "不允许连接内网 SMTP 服务器");
}
