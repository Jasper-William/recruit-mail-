import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { requireOrganizationId } from "@/lib/v2/org";
import { validateCandidateInput } from "@/lib/v2/candidates";
import { normalizeEmail } from "@/lib/validation/recipients";

export const runtime = "nodejs";
const COLS = "id,full_name,email,phone,current_title,current_company,location,summary,source,status,created_by,created_at,updated_at";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const orgId = await requireOrganizationId(user.id);
    const q = new URL(request.url).searchParams.get("q")?.trim().slice(0, 80);
    let query = supabaseAdmin().from("candidates").select(COLS)
      .eq("organization_id", orgId).order("created_at", { ascending: false }).limit(200);
    // Strip PostgREST filter metacharacters so q cannot widen the .or().
    const safeQ = q?.replace(/[%_,()*\\"]/g, "");
    if (safeQ) query = query.or(`full_name.ilike.%${safeQ}%,email.ilike.%${safeQ}%`);
    const { data, error } = await query;
    if (error) throw new ApiError(503, "V2_NOT_READY", "候选人库尚未就绪（迁移 0007 未执行）");
    return ok(data ?? []);
  } catch (error) { return fail(error); }
}

const schema = z.object({
  fullName: z.string().min(1).max(120),
  email: z.string().max(254).optional().nullable(),
  phone: z.string().max(40).optional().nullable(),
  currentTitle: z.string().max(120).optional().nullable(),
  currentCompany: z.string().max(120).optional().nullable(),
  location: z.string().max(80).optional().nullable(),
  summary: z.string().max(4000).optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const orgId = await requireOrganizationId(user.id);
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "请检查候选人信息");
    const invalid = validateCandidateInput(parsed.data);
    if (invalid) throw new ApiError(400, "VALIDATION_ERROR", invalid);
    const { data, error } = await supabaseAdmin().from("candidates").insert({
      organization_id: orgId,
      full_name: parsed.data.fullName.trim(),
      email: parsed.data.email ? normalizeEmail(parsed.data.email) : null,
      phone: parsed.data.phone || null,
      current_title: parsed.data.currentTitle || null,
      current_company: parsed.data.currentCompany || null,
      location: parsed.data.location || null,
      summary: parsed.data.summary || null,
      source: "MANUAL", created_by: user.id,
    }).select(COLS).single();
    if (error) {
      if (error.code === "23505") throw new ApiError(409, "CANDIDATE_EXISTS", "该邮箱候选人已在库中");
      throw new ApiError(503, "V2_NOT_READY", "候选人库尚未就绪（迁移 0007 未执行）");
    }
    await writeAudit(user.id, "CANDIDATE_CREATED", "candidate", data.id, { source: "MANUAL" });
    return ok(data, 201);
  } catch (error) { return fail(error); }
}
