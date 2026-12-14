import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { ApiError, configMissing, fail, ok } from "@/lib/utils/api";
import { CV_BUCKET } from "@/lib/v2/cv";

export const runtime = "nodejs";
export const maxDuration = 60;
const BATCH_LIMIT = 200;

/**
 * 30-day CV retention cleanup for Vercel Cron (same Bearer CRON_SECRET
 * pattern as process-queue). Deletes expired storage objects and marks
 * rows DELETED; rows whose storage deletion fails are marked EXPIRED
 * and retried on the next run. Counts are returned and audited.
 */
async function handle(request: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret) configMissing("CRON_SECRET");
    const auth = request.headers.get("authorization") || "";
    if (auth !== `Bearer ${secret}`) throw new ApiError(401, "UNAUTHORIZED", "未授权");

    const admin = supabaseAdmin();
    const now = new Date().toISOString();
    const { data: expired, error } = await admin.from("candidate_cvs")
      .select("id,storage_path,scan_status")
      .lt("expires_at", now).neq("scan_status", "DELETED")
      .order("expires_at", { ascending: true }).limit(BATCH_LIMIT);
    if (error)
      throw new ApiError(503, "V2_NOT_READY",
        "CV Discovery 数据表尚未就绪（迁移 0008 未执行），清理未执行。");

    let deleted = 0;
    let failed = 0;
    for (const cv of expired ?? []) {
      let storageGone = !cv.storage_path;
      if (cv.storage_path) {
        const { error: removeError } = await admin.storage
          .from(CV_BUCKET).remove([cv.storage_path as string]);
        storageGone = !removeError;
      }
      if (storageGone) {
        const { error: updateError } = await admin.from("candidate_cvs")
          .update({ scan_status: "DELETED", storage_path: null,
            deleted_at: now, updated_at: now })
          .eq("id", cv.id);
        if (updateError) failed++; else deleted++;
      } else {
        failed++;
        await admin.from("candidate_cvs")
          .update({ scan_status: "EXPIRED", updated_at: now })
          .eq("id", cv.id);
      }
    }

    const result = { scanned: expired?.length ?? 0, deleted, failed };
    await writeAudit(null, "CV_CLEANUP", "candidate_cv", undefined, result);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
export const GET = handle;
export const POST = handle;
