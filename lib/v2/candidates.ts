import { isValidEmail, normalizeEmail } from "@/lib/validation/recipients";

export type CandidateSource = "MANUAL" | "AI_SEARCH" | "EMAIL_CONTACT_IMPORT";

export interface CandidateInput {
  fullName: string;
  email?: string | null;
  phone?: string | null;
  currentTitle?: string | null;
  currentCompany?: string | null;
  location?: string | null;
  summary?: string | null;
}

/**
 * Link from a candidate detail page into the AI drafting page, carrying the
 * recipient so the consultant does not retype email/name. Prefill only —
 * the AI page still requires human review before any send.
 */
export function aiSendHrefForCandidate(candidate: { email?: string | null; name?: string | null }): string {
  const params = new URLSearchParams();
  if (candidate.email?.trim()) params.set("candidateEmail", candidate.email.trim());
  if (candidate.name?.trim()) params.set("candidateName", candidate.name.trim());
  const query = params.toString();
  return query ? `/ai-send?${query}` : "/ai-send";
}

export function validateCandidateInput(input: CandidateInput): string | null {
  if (!input.fullName?.trim()) return "请填写候选人姓名";
  if (input.fullName.trim().length > 120) return "姓名过长";
  if (input.email && !isValidEmail(input.email)) return "邮箱格式不正确";
  if ((input.summary ?? "").length > 4000) return "简介过长";
  return null;
}

/**
 * Parse manually pasted email contacts: one per line, "Name <email>",
 * "Name, email" or bare email. Returns deduped valid rows + counts.
 */
export function parseEmailContacts(text: string) {
  const rows: { fullName: string; email: string }[] = [];
  const seen = new Set<string>();
  let invalid = 0;
  let duplicates = 0;
  for (const line of text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    const match = line.match(/([^\s<>,;]+@[^\s<>,;]+)/);
    const email = match ? normalizeEmail(match[1]) : "";
    if (!email || !isValidEmail(email)) { invalid++; continue; }
    if (seen.has(email)) { duplicates++; continue; }
    seen.add(email);
    const name = line.replace(match![0], "").replace(/[<>,;]/g, " ").trim();
    rows.push({ fullName: name || email.split("@")[0], email });
  }
  return { rows, invalid, duplicates, total: rows.length + invalid + duplicates };
}
