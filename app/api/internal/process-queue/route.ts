import { processQueueBatch } from "@/lib/email/queue/process";
import { ApiError, configMissing, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Queue drain endpoint for Vercel Cron.
 * Vercel Cron sends `Authorization: Bearer $CRON_SECRET` when configured.
 */
async function handle(request: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret) configMissing("CRON_SECRET");
    const auth = request.headers.get("authorization") || "";
    if (auth !== `Bearer ${secret}`) throw new ApiError(401, "UNAUTHORIZED", "未授权");
    const result = await processQueueBatch(20);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
export const GET = handle;
export const POST = handle;
