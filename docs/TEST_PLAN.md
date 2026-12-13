# Test Plan

Automated (Vitest, `npm test`):
- Recipient parsing/dedupe/invalid + CSV email-column parsing (BULK-01..05).
- Credential encryption round-trip + tamper rejection.
- AI output parsing, invalid-JSON rejection, anti-fabrication prompt (AI-06/08/09).
- Bulk/DeepSeek structural isolation (BULK-14).
- SMTP SSRF guard (SEC-10), mode input validation (AI-04), header injection.
- Profile status machine INVITED/ACTIVE/DISABLED and page-guard structure (P0-01..P0-03).
- Queue exponential backoff and queue/history structure (P0-04/P0-05).
- Latest run 2026-12-12: 6 files, 30 tests passed; lint/typecheck/build passed (27 routes). Unit TESTED only — no integration/E2E VERIFIED yet.

Still required before production (need real accounts/credentials):
- Supabase RLS cross-user tests, admin invite/disable flow (SEC-01..07).
- Outlook/Gmail OAuth with test accounts, token revoke/refresh.
- SMTP test mailbox send; bulk queue end-to-end with test recipients only.
- E2E: login, homepage navigation, bulk import/preview, AI draft edit/send, history, admin.
- Visual screenshots at 1440x900, 1280x800, 768, 390 compared with DESIGN_REFERENCE.png.
