# Test Plan

Automated (Vitest, `npm test`):
- Recipient parsing/dedupe/invalid + CSV email-column parsing (BULK-01..05).
- Credential encryption round-trip + tamper rejection.
- AI output parsing, invalid-JSON rejection, anti-fabrication prompt (AI-06/08/09).
- Bulk/DeepSeek structural isolation (BULK-14).
- SMTP SSRF guard (SEC-10), mode input validation (AI-04), header injection.
- Profile status machine INVITED/ACTIVE/DISABLED and page-guard structure (P0-01..P0-03).
- Queue exponential backoff and queue/history structure (P0-04/P0-05).
- Latest: 14 files, 85 unit tests passed; Playwright E2E 4/4 (auth
  redirects, homepage two entries, bulk shell; screenshots.spec.ts
  regenerates 25 screenshots at 1440/1280/768/390 using a local Supabase
  test double — layout evidence only, not real integration).
  lint/typecheck/build pass.

Real-environment VERIFIED: admin login, invite QQ+Gmail, DeepSeek
JD+resume, Gmail connect+single send, bulk 2-recipient send,
production domain. See PROJECT_OVERVIEW §2.

Still open: cross-user isolation (two real accounts), SMTP real
mailbox, Outlook (BLOCKED, no tenant), Gmail revoke/refresh,
XLSX real file, remaining AI matrix (JD-only/resume-only/tones),
bulk negative cases at scale.
