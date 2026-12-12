import { requireUser } from "@/lib/auth/session";
import { createDeepSeekClient } from "@/lib/ai/deepseek";
import { aiGenerateSchema } from "@/lib/validation/schemas";
import { checkRateLimit } from "@/lib/rate-limit";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";

/** Generate a draft only. This endpoint must never send email. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const limit = Number(process.env.AI_RATE_LIMIT_PER_HOUR || 30);
    if (!checkRateLimit(`ai:${user.id}`, limit, 60 * 60 * 1000))
      throw new ApiError(429, "RATE_LIMITED", "AI 生成次数已达上限，请稍后再试");
    const parsed = aiGenerateSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      throw new ApiError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "请检查输入内容");
    const draft = await createDeepSeekClient().generate(parsed.data);
    return ok(draft);
  } catch (error) {
    return fail(error);
  }
}
