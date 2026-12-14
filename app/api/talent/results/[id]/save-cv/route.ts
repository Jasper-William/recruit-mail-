import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { requireOrganizationId } from "@/lib/v2/org";
import { CV_BUCKET, cvExpiresAt, cvStoragePath, type CvScanStatus } from "@/lib/v2/cv";
import { fetchCvFile } from "@/lib/v2/cv-fetch";
import { scanFile } from "@/lib/v2/clamav";
import {
  CV_COLS, getOwnCandidate, getOwnResult, v2Phase2NotReady,
} from "@/lib/v2/talent-server";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;
const schema = z.object({
  candidateId: z.string().uuid().optional().nullable(),
  confirmReview: z.boolean().optional(),
});

/**
 * Fetch and store the original CV for a search result.
 * - BLOCKED sources are refused; REVIEW needs confirmReview=true.
 * - Bytes are SSRF-guarded, size-capped and magic-checked server-side.
 * - Stored in the private candidate-cvs bucket, then ClamAV-scanned.
 * - Storage/ClamAV not configured => status recorded truthfully as
 *   NOT_CONFIGURED/ERROR and the file stays non-downloadable.
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    if (!checkRateLimit(`talent-save-cv:${user.id}`, 20, 60 * 60 * 1000))
      throw new ApiError(429, "RATE_LIMITED", "保存 CV 过于频繁，请稍后再试");
    const parsed = schema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "请检查请求参数");
    const orgId = await requireOrganizationId(user.id);
    const result = await getOwnResult(orgId, (await ctx.params).id);

    if (result.gate_status === "BLOCKED")
      throw new ApiError(403, "CV_SOURCE_BLOCKED", result.gate_reason || "该来源不可抓取");
    if (result.gate_status === "REVIEW" && !parsed.data.confirmReview)
      throw new ApiError(409, "CV_REVIEW_REQUIRED",
        `${result.gate_reason}。确认来源可信后再保存。`);

    const candidateId = parsed.data.candidateId || result.candidate_id;
    if (!candidateId)
      throw new ApiError(409, "CANDIDATE_REQUIRED", "请先一键建档，再保存 CV");
    await getOwnCandidate(orgId, candidateId);

    const admin = supabaseAdmin();
    // Already have a clean copy of this source for this candidate: reuse it.
    const { data: existing } = await admin.from("candidate_cvs")
      .select(CV_COLS)
      .eq("organization_id", orgId).eq("candidate_id", candidateId)
      .eq("source_url", result.url).eq("scan_status", "CLEAN")
      .gt("expires_at", new Date().toISOString()).not("storage_path", "is", null)
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (existing) return ok({ cv: existing, created: false, message: "该 CV 已保存且扫描通过" });

    const fetched = await fetchCvFile(result.url, { confirmReview: parsed.data.confirmReview });
    const storagePath = cvStoragePath(orgId, candidateId, randomUUID(), fetched.fileType);
    const expiresAt = cvExpiresAt().toISOString();

    const { data: cv, error: insertError } = await admin.from("candidate_cvs").insert({
      organization_id: orgId,
      candidate_id: candidateId,
      search_result_id: result.id,
      source_url: result.url,
      storage_path: null,
      filename: fetched.filename,
      content_type: fetched.contentType,
      size_bytes: fetched.bytes.length,
      scan_status: "PENDING",
      expires_at: expiresAt,
      created_by: user.id,
    }).select(CV_COLS).single();
    if (insertError || !cv) throw v2Phase2NotReady();

    const updateCv = async (patch: Record<string, unknown>) => {
      const { data } = await admin.from("candidate_cvs")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", cv.id).eq("organization_id", orgId).select(CV_COLS).single();
      return data ?? { ...cv, ...patch };
    };

    const upload = await admin.storage.from(CV_BUCKET).upload(
      storagePath, Buffer.from(fetched.bytes),
      { contentType: fetched.contentType, upsert: false });
    if (upload.error) {
      const bucketMissing = /bucket|not found/i.test(upload.error.message ?? "");
      const status: CvScanStatus = bucketMissing ? "NOT_CONFIGURED" : "ERROR";
      const detail = bucketMissing
        ? "私有存储 candidate-cvs 尚未创建（迁移 0008 未执行或 bucket 缺失），文件未保存、不可下载。"
        : "文件保存到私有存储失败，未保存、不可下载。";
      await updateCv({ scan_status: status, scan_detail: detail, storage_path: null });
      await writeAudit(user.id, "CV_SAVE_FAILED", "candidate_cv", cv.id as string,
        { candidateId, domain: result.domain, status });
      throw new ApiError(503, bucketMissing ? "STORAGE_NOT_CONFIGURED" : "CV_SAVE_FAILED", detail);
    }

    await updateCv({ storage_path: storagePath, scan_status: "SCANNING" });
    const scan = await scanFile(fetched.bytes, fetched.filename);
    const finalCv = await updateCv({
      scan_status: scan.status,
      scan_detail: scan.detail,
      scanned_at: scan.status === "NOT_CONFIGURED" ? null : new Date().toISOString(),
    });
    await writeAudit(user.id, "CV_SAVED", "candidate_cv", cv.id as string,
      { candidateId, domain: result.domain, fileType: fetched.fileType,
        sizeBytes: fetched.bytes.length, scanStatus: scan.status });

    const message = scan.status === "CLEAN"
      ? "CV 已保存且扫描通过，可在候选人详情下载（30 天后自动删除）"
      : scan.status === "NOT_CONFIGURED"
        ? "CV 已保存到私有存储，但扫描服务未配置，文件未扫描、不可下载"
        : "CV 已保存但已被隔离（扫描未通过），不可下载";
    return ok({ cv: finalCv, created: true, message }, 201);
  } catch (error) { return fail(error); }
}
