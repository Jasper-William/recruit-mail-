import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { requireOrganizationId } from "@/lib/v2/org";
import { createCandidateFromResult, getOwnResult } from "@/lib/v2/talent-server";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
const schema = z.object({ fullName: z.string().max(120).optional().nullable() });

/**
 * One-click candidate creation from a search result (source=AI_SEARCH).
 * Name is inferred from the title unless the client overrides it.
 * Idempotent: an already-linked result returns the existing candidate.
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    if (!checkRateLimit(`talent-candidate:${user.id}`, 60, 60 * 60 * 1000))
      throw new ApiError(429, "RATE_LIMITED", "建档过于频繁，请稍后再试");
    const parsed = schema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "请检查候选人姓名");
    const orgId = await requireOrganizationId(user.id);
    const result = await getOwnResult(orgId, (await ctx.params).id);
    const { candidate, created } = await createCandidateFromResult(
      user.id, orgId, result, parsed.data.fullName);
    return ok({ candidate, created }, created ? 201 : 200);
  } catch (error) { return fail(error); }
}
