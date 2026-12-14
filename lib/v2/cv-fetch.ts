import { lookup } from "node:dns/promises";
import { ApiError } from "@/lib/utils/api";
import {
  CV_MAX_BYTES, contentTypeFor, evaluateSourceGate, isContentTypeAllowed,
  isPrivateOrReservedIp, safeCvFilename, verifyFileMagic,
} from "./cv";

/**
 * Server-side CV fetch with SSRF defence. Every hop (including each
 * redirect target) must pass the source gate and resolve only to public
 * addresses. Residual risk: DNS rebinding between lookup and connect
 * (TOCTOU) cannot be fully pinned with fetch; the gate + per-hop checks
 * + https-only + size/time caps keep the blast radius small, and files
 * still need ClamAV CLEAN before download. See docs/V2_0_1_PHASE2.md.
 */
const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 20_000;

export interface FetchedCv {
  bytes: Uint8Array;
  fileType: "PDF" | "DOCX";
  contentType: string;
  filename: string;
  finalUrl: string;
}

async function assertPublicHost(hostname: string): Promise<void> {
  const addresses = await lookup(hostname, { all: true }).catch(() => {
    throw new ApiError(502, "CV_FETCH_FAILED", "无法解析来源域名，保存失败");
  });
  if (addresses.length === 0 || addresses.some((a) => isPrivateOrReservedIp(a.address)))
    throw new ApiError(403, "CV_SOURCE_BLOCKED", "来源解析到内网地址，已拦截");
}

async function readCapped(res: Response): Promise<Uint8Array> {
  const declared = Number(res.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > CV_MAX_BYTES)
    throw new ApiError(413, "CV_TOO_LARGE", "CV 文件超过 10MB 上限，未保存");
  if (!res.body) {
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length > CV_MAX_BYTES)
      throw new ApiError(413, "CV_TOO_LARGE", "CV 文件超过 10MB 上限，未保存");
    return buf;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > CV_MAX_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new ApiError(413, "CV_TOO_LARGE", "CV 文件超过 10MB 上限，未保存");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.length; }
  return out;
}

/**
 * Fetch a CV file. BLOCKED sources are refused; REVIEW sources require
 * explicit human confirmation (confirmReview) and still must return real
 * PDF/DOCX bytes. Never fabricates success.
 */
export async function fetchCvFile(
  rawUrl: string,
  options: { confirmReview?: boolean } = {},
): Promise<FetchedCv> {
  let current = rawUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const gate = evaluateSourceGate(current);
    if (gate.status === "BLOCKED")
      throw new ApiError(403, "CV_SOURCE_BLOCKED", gate.reason);
    if (gate.status === "REVIEW" && !options.confirmReview)
      throw new ApiError(409, "CV_REVIEW_REQUIRED", `${gate.reason}。确认来源可信后再保存。`);
    await assertPublicHost(gate.domain);

    let res: Response;
    try {
      res = await fetch(current, {
        redirect: "manual",
        headers: {
          "User-Agent": "Link-HR-RecruitMail/2.0 (+candidate CV fetch)",
          Accept: "application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
    } catch {
      throw new ApiError(502, "CV_FETCH_FAILED", "抓取 CV 失败（网络或超时），请稍后重试");
    }

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location || hop === MAX_REDIRECTS)
        throw new ApiError(502, "CV_FETCH_FAILED", "来源重定向异常，未保存");
      // Next loop re-runs gate + DNS checks on the redirect target, so a
      // redirect into a private network or login wall is still blocked.
      current = new URL(location, current).toString();
      continue;
    }
    if (!res.ok)
      throw new ApiError(502, "CV_FETCH_FAILED", `来源返回 HTTP ${res.status}，未保存`);

    const declaredType = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (declaredType === "text/html" || declaredType.startsWith("text/"))
      throw new ApiError(422, "CV_INVALID_FILE", "来源返回的是网页而非 CV 文件，未保存");

    const bytes = await readCapped(res);
    const magic = verifyFileMagic(bytes);
    if (!magic.ok || !magic.fileType)
      throw new ApiError(422, "CV_INVALID_FILE", `${magic.reason}，未保存`);
    if (!isContentTypeAllowed(declaredType, magic.fileType))
      throw new ApiError(422, "CV_INVALID_FILE", "文件类型与内容不一致，未保存");

    return {
      bytes,
      fileType: magic.fileType,
      contentType: contentTypeFor(magic.fileType),
      filename: safeCvFilename(current, magic.fileType),
      finalUrl: current,
    };
  }
  throw new ApiError(502, "CV_FETCH_FAILED", "来源重定向次数过多，未保存");
}
