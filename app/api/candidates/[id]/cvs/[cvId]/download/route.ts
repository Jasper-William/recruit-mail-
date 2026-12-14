import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { requireOrganizationId } from "@/lib/v2/org";
import { CV_BUCKET, canDownloadCv, type CvScanStatus } from "@/lib/v2/cv";
import { CV_COLS, getOwnCandidate, v2Phase2NotReady } from "@/lib/v2/talent-server";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
const SIGNED_URL_TTL_SECONDS = 300;

/**
 * Issue a short-lived signed URL for a CV file. Only CLEAN + unexpired
 * files in the caller's organization; every download is audited.
 */
export async function POST(
  _req: Request,
  ctx: { params: Promise<{ id: string; cvId: string }> },
) {
  try {
    const user = await requireUser();
    if (!checkRateLimit(`cv-download:${user.id}`, 60, 60 * 60 * 1000))
      throw new ApiError(429, "RATE_LIMITED", "下载过于频繁，请稍后再试");
    const orgId = await requireOrganizationId(user.id);
    const { id: candidateId, cvId } = await ctx.params;
    await getOwnCandidate(orgId, candidateId);

    const admin = supabaseAdmin();
    const { data: cv, error } = await admin.from("candidate_cvs")
      .select(CV_COLS)
      .eq("id", cvId).eq("organization_id", orgId).eq("candidate_id", candidateId)
      .maybeSingle();
    if (error) throw v2Phase2NotReady();
    if (!cv) throw new ApiError(404, "NOT_FOUND", "CV 文件不存在或无权访问");

    const check = canDownloadCv({
      scan_status: cv.scan_status as CvScanStatus,
      expires_at: cv.expires_at as string,
      storage_path: cv.storage_path as string | null,
    });
    if (!check.ok || !cv.storage_path)
      throw new ApiError(403, "CV_NOT_DOWNLOADABLE", check.reason);

    const { data: signed, error: signError } = await admin.storage
      .from(CV_BUCKET)
      .createSignedUrl(cv.storage_path as string, SIGNED_URL_TTL_SECONDS, {
        download: cv.filename as string,
      });
    if (signError || !signed?.signedUrl)
      throw new ApiError(503, "STORAGE_NOT_CONFIGURED", "私有存储暂不可用，无法生成下载链接");

    await writeAudit(user.id, "CV_DOWNLOADED", "candidate_cv", cvId,
      { candidateId, filename: cv.filename });
    return ok({
      url: signed.signedUrl,
      filename: cv.filename,
      expiresInSeconds: SIGNED_URL_TTL_SECONDS,
    });
  } catch (error) { return fail(error); }
}
