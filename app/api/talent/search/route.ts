import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { writeAudit } from "@/lib/audit";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { searchTalent, SearchNotConfiguredError } from "@/lib/v2/search";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
const schema = z.object({
  mode: z.enum(["JD", "KEYWORD"]),
  jdText: z.string().max(8000).optional(),
  candidateName: z.string().max(120).optional(),
  keywords: z.string().max(500).optional(),
});

/** Manually triggered talent search. Never auto-runs, never auto-creates candidates. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (!checkRateLimit(`talent-search:${user.id}`, 30, 60 * 60 * 1000))
      throw new ApiError(429, "RATE_LIMITED", "搜索过于频繁，请稍后再试");
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "请检查搜索条件");
    try {
      const results = await searchTalent(parsed.data);
      await writeAudit(user.id, "TALENT_SEARCH", "talent_search", undefined,
        { mode: parsed.data.mode, resultCount: results.length });
      return ok({ mode: parsed.data.mode, results });
    } catch (e) {
      if (e instanceof SearchNotConfiguredError)
        throw new ApiError(503, e.code, e.message);
      throw new ApiError(502, "SEARCH_FAILED", e instanceof Error ? e.message : "搜索失败");
    }
  } catch (error) { return fail(error); }
}
