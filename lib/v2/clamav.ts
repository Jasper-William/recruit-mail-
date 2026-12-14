/**
 * ClamAV worker interface (owner decision: independent ClamAV worker,
 * no budget). Phase 1 ships the contract + worker skeleton
 * (workers/clamav). Until CLAMAV_WORKER_URL is configured, scanning is
 * explicitly NOT_CONFIGURED and files must never be treated as clean
 * or downloadable.
 */
export type ScanStatus = "CLEAN" | "INFECTED" | "ERROR" | "NOT_CONFIGURED";
export interface ScanResult { status: ScanStatus; detail: string }

export async function scanFile(bytes: Uint8Array, filename: string): Promise<ScanResult> {
  const url = process.env.CLAMAV_WORKER_URL;
  if (!url) return { status: "NOT_CONFIGURED", detail: "ClamAV Worker 尚未配置，文件未扫描，不可下载。" };
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/scan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "X-Filename": encodeURIComponent(filename),
        ...(process.env.CLAMAV_WORKER_TOKEN
          ? { Authorization: `Bearer ${process.env.CLAMAV_WORKER_TOKEN}` } : {}),
      },
      body: Buffer.from(bytes),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) return { status: "ERROR", detail: `扫描服务异常（HTTP ${res.status}）` };
    const data = (await res.json()) as { status?: string; detail?: string };
    if (data.status === "CLEAN" || data.status === "INFECTED")
      return { status: data.status, detail: data.detail ?? "" };
    return { status: "ERROR", detail: data.detail ?? "扫描结果未知" };
  } catch {
    return { status: "ERROR", detail: "扫描服务不可达" };
  }
}
