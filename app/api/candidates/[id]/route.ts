import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { requireOrganizationId } from "@/lib/v2/org";

export const runtime = "nodejs";
const COLS = "id,full_name,email,phone,current_title,current_company,location,summary,source,status,created_by,created_at,updated_at";

async function ownCandidate(userId: string, id: string) {
  const orgId = await requireOrganizationId(userId);
  const { data } = await supabaseAdmin().from("candidates").select(COLS)
    .eq("id", id).eq("organization_id", orgId).maybeSingle();
  if (!data) throw new ApiError(404, "NOT_FOUND", "候选人不存在或无权访问");
  return { orgId, candidate: data };
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { candidate } = await ownCandidate(user.id, (await ctx.params).id);
    return ok(candidate);
  } catch (error) { return fail(error); }
}

const patchSchema = z.object({
  status: z.enum(["NEW", "CONTACTED", "IN_PROCESS", "ARCHIVED"]).optional(),
  summary: z.string().max(4000).optional().nullable(),
  currentTitle: z.string().max(120).optional().nullable(),
  currentCompany: z.string().max(120).optional().nullable(),
});

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const id = (await ctx.params).id;
    const { orgId } = await ownCandidate(user.id, id);
    const parsed = patchSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "请检查修改内容");
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (parsed.data.status) patch.status = parsed.data.status;
    if (parsed.data.summary !== undefined) patch.summary = parsed.data.summary?.trim() || null;
    if (parsed.data.currentTitle !== undefined) patch.current_title = parsed.data.currentTitle?.trim() || null;
    if (parsed.data.currentCompany !== undefined) patch.current_company = parsed.data.currentCompany?.trim() || null;
    const { data, error } = await supabaseAdmin().from("candidates").update(patch)
      .eq("id", id).eq("organization_id", orgId).select(COLS).single();
    if (error) throw new ApiError(500, "UPDATE_FAILED", "更新候选人失败");
    await writeAudit(user.id, "CANDIDATE_UPDATED", "candidate", id, {});
    return ok(data);
  } catch (error) { return fail(error); }
}
