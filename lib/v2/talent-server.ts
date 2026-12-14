import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { ApiError } from "@/lib/utils/api";
import { buildCandidateSummary, inferCandidateName } from "./cv";

/** Shared server helpers for talent search results / candidate CVs. */

export function v2Phase2NotReady(): ApiError {
  return new ApiError(503, "V2_NOT_READY",
    "CV Discovery 数据表尚未就绪（迁移 0008 未执行），请联系管理员执行迁移后再试。");
}

export interface TalentResultRow {
  id: string;
  search_id: string;
  organization_id: string;
  title: string;
  url: string;
  snippet: string;
  domain: string;
  file_type: string;
  gate_status: string;
  gate_reason: string;
  candidate_id: string | null;
  created_at: string;
}

export const RESULT_COLS =
  "id,search_id,organization_id,title,url,snippet,domain,file_type,gate_status,gate_reason,candidate_id,created_at";
export const CANDIDATE_COLS =
  "id,full_name,email,phone,current_title,current_company,location,summary,source,status,created_by,created_at,updated_at";
export const CV_COLS =
  "id,candidate_id,search_result_id,source_url,storage_path,filename,content_type,size_bytes,scan_status,scan_detail,scanned_at,expires_at,created_by,created_at,updated_at";

export async function getOwnResult(orgId: string, resultId: string): Promise<TalentResultRow> {
  const { data, error } = await supabaseAdmin().from("talent_search_results")
    .select(RESULT_COLS).eq("id", resultId).eq("organization_id", orgId).maybeSingle();
  if (error) throw v2Phase2NotReady();
  if (!data) throw new ApiError(404, "NOT_FOUND", "搜索结果不存在或无权访问");
  return data as TalentResultRow;
}

export async function getOwnCandidate(orgId: string, candidateId: string) {
  const { data, error } = await supabaseAdmin().from("candidates")
    .select(CANDIDATE_COLS).eq("id", candidateId).eq("organization_id", orgId).maybeSingle();
  if (error) throw v2Phase2NotReady();
  if (!data) throw new ApiError(404, "NOT_FOUND", "候选人不存在或无权访问");
  return data;
}

/**
 * One-click candidate creation from a search result. Idempotent: a result
 * already linked to a candidate returns that candidate instead of
 * creating a duplicate.
 */
export async function createCandidateFromResult(
  userId: string,
  orgId: string,
  result: TalentResultRow,
  fullNameOverride?: string | null,
): Promise<{ candidate: Record<string, unknown>; created: boolean }> {
  const admin = supabaseAdmin();
  if (result.candidate_id) {
    const existing = await getOwnCandidate(orgId, result.candidate_id);
    return { candidate: existing as Record<string, unknown>, created: false };
  }
  const fullName = fullNameOverride?.trim().slice(0, 120) || inferCandidateName(result.title);
  const { data: candidate, error } = await admin.from("candidates").insert({
    organization_id: orgId,
    full_name: fullName,
    summary: buildCandidateSummary(result),
    source: "AI_SEARCH",
    created_by: userId,
  }).select(CANDIDATE_COLS).single();
  if (error || !candidate) throw v2Phase2NotReady();

  // Link only if still unlinked; if a concurrent request won the race,
  // remove our duplicate and return the winner.
  const { data: linked } = await admin.from("talent_search_results")
    .update({ candidate_id: candidate.id })
    .eq("id", result.id).eq("organization_id", orgId)
    .is("candidate_id", null).select("id,candidate_id").maybeSingle();
  if (!linked) {
    await admin.from("candidates").delete()
      .eq("id", candidate.id).eq("organization_id", orgId);
    const fresh = await getOwnResult(orgId, result.id);
    if (fresh.candidate_id) {
      const existing = await getOwnCandidate(orgId, fresh.candidate_id);
      return { candidate: existing as Record<string, unknown>, created: false };
    }
    throw new ApiError(409, "CANDIDATE_LINK_FAILED", "建档冲突，请重试");
  }
  await writeAudit(userId, "CANDIDATE_CREATED", "candidate", candidate.id as string,
    { source: "AI_SEARCH", searchResultId: result.id, domain: result.domain });
  return { candidate: candidate as Record<string, unknown>, created: true };
}
