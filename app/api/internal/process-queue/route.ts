import { drainQueue } from "@/lib/email/queue/process";
import { fail, ok } from "@/lib/utils/api";
import { requireCronAuth } from "@/lib/security/cron";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Queue drain endpoint for Vercel Cron.
 * Vercel Cron sends `Authorization: Bearer $CRON_SECRET` when configured.
 */
async function handle(request: Request) {
  try {
    requireCronAuth(request);
    const result = await drainQueue(50_000, 20);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
export const GET = handle;
export const POST = handle;
