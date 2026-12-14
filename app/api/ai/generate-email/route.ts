import { requireUser } from "@/lib/auth/session";
import { createDeepSeekClient } from "@/lib/ai/deepseek";
import { aiGenerateSchema } from "@/lib/validation/schemas";
import { claimAiGeneration } from "@/lib/rate-limit/ai";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { getAppSettings } from "@/lib/admin/settings";

export const runtime = "nodejs";

/** Generate a draft only. This endpoint must never send email. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = aiGenerateSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      throw new ApiError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "请检查输入内容");
    // DB-backed hourly counter (migration 0004); safely falls back to the
    // in-process limiter until that migration has been applied.
    // Admin-tunable hourly AI limit (app_settings, migration 0006;
    // falls back to AI_RATE_LIMIT_PER_HOUR until applied).
    const { settings } = await getAppSettings();
    const limit = settings.aiHourlyLimitPerUser;
    const claim = await claimAiGeneration(user.id, limit);
    if (!claim.allowed)
      throw new ApiError(429, "RATE_LIMITED", "AI 生成次数已达上限，请稍后再试");
    const draft = await createDeepSeekClient().generate(parsed.data);
    return ok(draft);
  } catch (error) {
    return fail(error);
  }
}
