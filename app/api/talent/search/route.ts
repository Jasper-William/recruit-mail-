import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { buildSearchQuery, searchTalent, SearchNotConfiguredError } from "@/lib/v2/search";
import { evaluateSourceGate } from "@/lib/v2/cv";
import { requireOrganizationId } from "@/lib/v2/org";
import { RESULT_COLS, v2Phase2NotReady } from "@/lib/v2/talent-server";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
const schema = z.object({
  mode: z.enum(["JD", "KEYWORD"]),
  jdText: z.string().max(8000).optional(),
  candidateName: z.string().max(120).optional(),
  keywords: z.string().max(500).optional(),
});

function mapResult(row: Record<string, unknown>) {
  return {
    id: row.id,
    title: row.title,
    url: row.url,
    snippet: row.snippet,
    domain: row.domain,
    fileType: row.file_type,
    gateStatus: row.gate_status,
    gateReason: row.gate_reason,
    candidateId: row.candidate_id ?? null,
  };
}

/**
 * Manually triggered talent search. Results are persisted with a source
 * gate annotation (migration 0008); if the tables are not ready this
 * returns an explicit 503 V2_NOT_READY instead of pretending. Never
 * auto-creates candidates or contacts anyone.
 */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (!checkRateLimit(`talent-search:${user.id}`, 30, 60 * 60 * 1000))
      throw new ApiError(429, "RATE_LIMITED", "搜索过于频繁，请稍后再试");
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "请检查搜索条件");
    const orgId = await requireOrganizationId(user.id);
    const admin = supabaseAdmin();

    // Fail fast before spending provider quota when migration 0008 is absent.
    const probe = await admin.from("talent_searches").select("id").limit(1);
    if (probe.error) throw v2Phase2NotReady();

    let results;
    try {
      results = await searchTalent(parsed.data);
    } catch (e) {
      if (e instanceof SearchNotConfiguredError)
        throw new ApiError(503, e.code, e.message);
      throw new ApiError(502, "SEARCH_FAILED", e instanceof Error ? e.message : "搜索失败");
    }

    const { data: search, error: searchError } = await admin.from("talent_searches").insert({
      organization_id: orgId,
      created_by: user.id,
      mode: parsed.data.mode,
      query_text: buildSearchQuery(parsed.data).slice(0, 2000),
      candidate_name: parsed.data.candidateName?.trim() || null,
      keywords: parsed.data.keywords?.trim() || null,
      provider: "EXA",
      result_count: results.length,
    }).select("id").single();
    if (searchError || !search) throw v2Phase2NotReady();

    let saved: Record<string, unknown>[] = [];
    if (results.length > 0) {
      const rows = results.map((r) => {
        const gate = evaluateSourceGate(r.url);
        return {
          search_id: search.id,
          organization_id: orgId,
          title: r.title.slice(0, 500),
          url: r.url.slice(0, 2000),
          snippet: r.snippet.slice(0, 2000),
          domain: gate.domain,
          file_type: gate.fileType,
          gate_status: gate.status,
          gate_reason: gate.reason,
          published_date: r.publishedDate ?? null,
        };
      });
      const { data, error } = await admin.from("talent_search_results")
        .insert(rows).select(RESULT_COLS);
      if (error || !data) throw v2Phase2NotReady();
      saved = data as Record<string, unknown>[];
    }

    await writeAudit(user.id, "TALENT_SEARCH", "talent_search", search.id as string,
      { mode: parsed.data.mode, resultCount: saved.length });
    return ok({ searchId: search.id, mode: parsed.data.mode, results: saved.map(mapResult) });
  } catch (error) { return fail(error); }
}

/** Search history for the caller's organization, paginated. */
export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const orgId = await requireOrganizationId(user.id);
    const params = new URL(request.url).searchParams;
    const page = Math.max(1, Number(params.get("page")) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(params.get("pageSize")) || 20));
    const from = (page - 1) * pageSize;
    const { data, error, count } = await supabaseAdmin().from("talent_searches")
      .select("id,mode,query_text,candidate_name,keywords,provider,result_count,created_by,created_at",
        { count: "exact" })
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw v2Phase2NotReady();
    return ok({ items: data ?? [], page, pageSize, total: count ?? 0 });
  } catch (error) { return fail(error); }
}
