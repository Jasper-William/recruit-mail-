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

const EMAIL_HEADERS = ["email", "e-mail", "邮箱", "邮箱地址", "邮件地址", "mail"];

/** Stringify one spreadsheet/CSV cell; hyperlink cells may carry an object. */
function cellText(cell: unknown): string {
  if (cell === null || cell === undefined) return "";
  if (typeof cell === "string") return cell.trim().replace(/^mailto:/i, "");
  if (typeof cell === "number" || typeof cell === "boolean") return String(cell);
  if (cell instanceof Date) return cell.toISOString();
  if (typeof cell === "object") {
    const obj = cell as Record<string, unknown>;
    for (const key of ["value", "text", "hyperlink", "href"]) {
      if (typeof obj[key] === "string") return (obj[key] as string).trim().replace(/^mailto:/i, "");
    }
  }
  return "";
}

/**
 * Parse recipient rows from a spreadsheet (xlsx) or CSV grid.
 * Uses the `email` / `邮箱` column when a header row names one,
 * otherwise the first column. Reuses the same dedupe/valid/invalid
 * accounting as manual input.
 */
export function parseRecipientRows(
  rows: readonly (readonly unknown[])[],
): RecipientParseResult & { columns: string[] } {
  const grid = rows
    .map((row) => row.map(cellText))
    .filter((row) => row.some((cell) => cell.length > 0));
  if (grid.length === 0) return { total: 0, valid: [], duplicates: [], invalid: [], columns: [] };
  const header = grid[0].map((h) => h.toLowerCase().replace(/\s+/g, ""));
  const emailIdx = header.findIndex((h) => EMAIL_HEADERS.includes(h));
  const hasHeader = emailIdx >= 0 || header.some((h) => /name|姓名|phone|电话/.test(h));
  const col = emailIdx >= 0 ? emailIdx : 0;
  const dataRows = hasHeader ? grid.slice(1) : grid;
  const values = dataRows.map((row) => row[col] ?? "").filter(Boolean);
  return { ...parseRecipients(values), columns: hasHeader ? grid[0] : [] };
}

/** Minimal CSV parser: finds the `email` column (case-insensitive) or first column. */
export function parseCsvRecipients(csvText: string): RecipientParseResult & { columns: string[] } {
  const lines = csvText.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim().length > 0);
  const splitRow = (line: string) =>
    line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
  return parseRecipientRows(lines.map(splitRow));
}
