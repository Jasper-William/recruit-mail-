/**
 * Talent search provider abstraction. Phase 1: Exa PoC only.
 * Owner decision: Exa first for PoC; production use only after vendor
 * terms are approved. Without EXA_API_KEY this returns a clear
 * not-configured error — never fabricated results. Search is always
 * manually triggered by a consultant; nothing auto-searches.
 */
export type TalentSearchMode = "JD" | "KEYWORD";

export interface TalentSearchInput {
  mode: TalentSearchMode;
  jdText?: string;
  candidateName?: string;
  keywords?: string;
  limit?: number;
}
export interface TalentSearchResult {
  title: string;
  url: string;
  snippet: string;
  publishedDate?: string | null;
}

export function buildSearchQuery(input: TalentSearchInput): string {
  if (input.mode === "JD") {
    const jd = (input.jdText ?? "").replace(/\s+/g, " ").trim().slice(0, 600);
    return jd ? `candidate resume CV profile matching job description: ${jd}` : "";
  }
  const parts = [input.candidateName, input.keywords].map((s) => s?.trim()).filter(Boolean);
  return parts.length ? `${parts.join(" ")} resume CV profile` : "";
}

export class SearchNotConfiguredError extends Error {
  code = "EXA_NOT_CONFIGURED";
  constructor() { super("Exa 搜索尚未配置（缺少 EXA_API_KEY），当前无法搜索。配置并通过供应商条款审核后再启用。"); }
}

export async function searchTalent(input: TalentSearchInput): Promise<TalentSearchResult[]> {
  const query = buildSearchQuery(input);
  if (!query) throw new Error(input.mode === "JD" ? "请粘贴 JD 内容" : "请填写候选人姓名或关键词");
  const apiKey = process.env.EXA_API_KEY;
  if (!apiKey) throw new SearchNotConfiguredError();
  const res = await fetch("https://api.exa.ai/search", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": apiKey },
    body: JSON.stringify({
      query,
      numResults: Math.min(Math.max(input.limit ?? 10, 1), 25),
      contents: { text: { maxCharacters: 800 } },
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Exa 搜索失败（HTTP ${res.status}），请稍后重试`);
  const data = (await res.json()) as { results?: Record<string, unknown>[] };
  return (data.results ?? []).map((r) => ({
    title: String(r.title ?? "未命名结果"),
    url: String(r.url ?? ""),
    snippet: String(r.text ?? "").slice(0, 800),
    publishedDate: typeof r.publishedDate === "string" ? r.publishedDate : null,
  })).filter((r) => r.url);
}
