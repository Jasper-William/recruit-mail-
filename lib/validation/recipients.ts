const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}
export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  return email.length <= 254 && EMAIL_RE.test(email) && !email.includes("..");
}

export interface RecipientParseResult {
  total: number;
  valid: string[];
  duplicates: string[];
  invalid: string[];
}

/** Parse manual input separated by comma, semicolon, whitespace or newline. */
export function parseRecipients(input: string | string[]): RecipientParseResult {
  const tokens = (Array.isArray(input) ? input.join("\n") : input)
    .split(/[\s,;，；]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const valid: string[] = [];
  const duplicates: string[] = [];
  const invalid: string[] = [];
  for (const token of tokens) {
    const email = normalizeEmail(token.replace(/^<|>$/g, ""));
    if (!isValidEmail(email)) {
      invalid.push(token);
    } else if (seen.has(email)) {
      duplicates.push(email);
    } else {
      seen.add(email);
      valid.push(email);
    }
  }
  return { total: tokens.length, valid, duplicates, invalid };
}

/** Minimal CSV parser: finds the `email` column (case-insensitive) or first column. */
export function parseCsvRecipients(csvText: string): RecipientParseResult & { columns: string[] } {
  const lines = csvText.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { total: 0, valid: [], duplicates: [], invalid: [], columns: [] };
  const splitRow = (line: string) =>
    line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
  const header = splitRow(lines[0]).map((h) => h.toLowerCase());
  const emailIdx = header.findIndex((h) => ["email", "e-mail", "邮箱", "mail"].includes(h));
  const hasHeader = emailIdx >= 0 || header.some((h) => /name|姓名|phone|电话/.test(h));
  const col = emailIdx >= 0 ? emailIdx : 0;
  const rows = hasHeader ? lines.slice(1) : lines;
  const values = rows.map((line) => splitRow(line)[col] ?? "").filter(Boolean);
  return { ...parseRecipients(values), columns: hasHeader ? splitRow(lines[0]) : [] };
}
