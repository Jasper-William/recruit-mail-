# Recruit Mail — Product Alignment Audit

> 历史文档（审计/验收证据）。当前状态以 `docs/PROJECT_OVERVIEW.md` 为准（2026-12-14）。

Audit date: 2026-12-12 (Asia/Shanghai)
Instruction: V2.0 全面纠偏版. Product authority remains `docs/PRD.md` V1.1.

## 1. Current real state (verified, not assumed)

| Item | Evidence | State |
|---|---|---|
| Repository | `Jasper-William/recruit-mail-`, private, default branch `main` | VERIFIED |
| `main` HEAD | `d2e137c4401d0893f7e763954b629c9346c754dd` (Initial commit only) | VERIFIED |
| `feature/full-stack-v1` HEAD (remote) | `f2c751156ab1fc26c4981e7daebde0eb495a25c8` | VERIFIED |
| Pull Request | #2, open, draft, head `feature/full-stack-v1`, base `main` | VERIFIED |
| Other PRs | None (list_pull_requests state=all returned only #2) | VERIFIED |
| Issues | Only #1 `[Epic] Recruit Mail V1.0 delivery tracking`; the 22 PRD §16.3 module issues and P0 bug issues do not exist yet | VERIFIED |
| Local branch | `feature/full-stack-v1`, clean tree at audit start, 6 local commits ending `7a922a8` | VERIFIED |
| Design reference | `docs/DESIGN_REFERENCE.png` exists locally (1.6 MB, supplied by product owner) but is **not in the GitHub repository** because the snapshot push channel rejects binary files. Homepage visual acceptance against the repo copy is therefore BLOCKED until the file is added to the repo by an approved route. No substitute image may be used. | BLOCKED |
| Screenshots | `docs/screenshots/` exists and is empty. No browser screenshot acceptance has been done. | NOT_STARTED |
| Vercel | Project `recruit-mail` created and linked to the repo, production branch `main`. A first deployment that Vercel marked `target: production` was canceled before READY. No Preview deployment exists. No domain was switched. | IMPLEMENTED (project only) |
| Supabase / DeepSeek / Microsoft / Google | Not provisioned. No real Auth, DB, AI or mailbox integration has been verified. | BLOCKED |
| Tests at audit start | 4 unit test files, 19 tests (recipients, CSV, crypto, AI parsing, bulk/DeepSeek isolation, SMTP SSRF). No integration or E2E tests. | TESTED (unit only) |

Status vocabulary used in this project: NOT_STARTED / IN_PROGRESS / BLOCKED /
IMPLEMENTED / TESTED / VERIFIED / ACCEPTED. IMPLEMENTED ≠ TESTED ≠ VERIFIED ≠ ACCEPTED.

## 2. Feature completion (honest status)

| Area | Status | Evidence / gap |
|---|---|---|
| Homepage structure & copy | IMPLEMENTED | `app/page.tsx` matches required hero, two cards, connect entry; not screenshot-verified |
| Login page | IMPLEMENTED | `app/login/page.tsx`; no redirect for already-logged-in users (P0-01) |
| Bulk send UI + CSV | IMPLEMENTED | `app/bulk-send/page.tsx`; XLSX not supported (CSV only, documented) |
| AI generate UI (JD/resume/both) | IMPLEMENTED | `app/ai-send/page.tsx`; DeepSeek not verified with a real key |
| Email accounts UI | IMPLEMENTED | `app/email-accounts/page.tsx` |
| History UI | IMPLEMENTED | `app/history/page.tsx`; data completeness gap P0-05 |
| Admin users UI | IMPLEMENTED | `app/admin/users/page.tsx`; activation gap P0-03 |
| Auth & authorization (API) | IMPLEMENTED | `lib/auth/session.ts` server-side role/status checks; INVITED gap P0-03 |
| Page-level login protection | NOT_STARTED (except conditional homepage) | P0-01 |
| Global user/mailbox state in header | NOT_STARTED on business pages | P0-02 |
| Database schema + RLS | IMPLEMENTED | `supabase/migrations/0001_init.sql`; never executed on a real Supabase project |
| Bulk queue | IMPLEMENTED, not reliable enough | P0-04 |
| Outlook / Gmail OAuth | IMPLEMENTED_BUT_NOT_VERIFIED | Microsoft ID token is decoded without signature validation (P1) |
| SMTP | IMPLEMENTED_BUT_NOT_VERIFIED | SSRF guard + encryption present, no real mailbox test |
| DeepSeek generation | IMPLEMENTED_BUT_NOT_VERIFIED | Anti-fabrication prompt + structured parsing unit-tested |
| File extraction TXT/PDF/DOCX | IMPLEMENTED | In-memory, size/extension/magic checks |
| Audit logging | IMPLEMENTED | `lib/audit/` |
| Vercel Preview | NOT_STARTED | Project linked only |
| Production readiness | NOT_STARTED | Requires product-owner approval |

No out-of-scope features were found: no CRM, ATS, candidate database, job
management, follow-up automation, open/click tracking, tracking pixels,
scraping, AI auto-send, or AI bulk rewriting. Bulk path does not import
DeepSeek (enforced by `tests/unit/bulk-isolation.test.ts`).

## 3. Findings

Each finding: description / files / current behavior / PRD requirement / risk /
fix / acceptance.

### P0-01 Page-level login protection missing
- Files: `app/layout.tsx`, `app/page.tsx`, `app/bulk-send/page.tsx`,
  `app/ai-send/page.tsx`, `app/email-accounts/page.tsx`, `app/history/page.tsx`,
  `app/admin/users/page.tsx`, `app/login/page.tsx`
- Current: root layout has no auth guard. Homepage redirects only when
  Supabase **and** service-role env are configured. Business pages are client
  components with no server guard; only their APIs return 401. `/login` does
  not redirect an already-authenticated user.
- PRD: §4.1 / SEC-01 — unauthenticated business-page access redirects to
  `/login`; disabled and unactivated users cannot use business pages.
- Risk: product appears usable without login; page shells and workflows leak;
  acceptance SEC-01 fails.
- Fix: server-side page guard (`requirePageUser`) in a protected shell used by
  every business route; homepage always requires an ACTIVE user; `/login`
  redirects ACTIVE users home and INVITED users to activation.
- Acceptance: SEC-01..SEC-07 automated/structural tests + manual Preview check.

### P0-02 Hardcoded header state on business pages
- Files: `components/layout/PageShell.tsx`, `components/layout/TopBar.tsx`
- Current: `PageShell` renders `<TopBar emailStatus="none" />` with default
  initial `M`, no admin flag, logged-out menu, on every business page.
- PRD: §3.3/§3.4 — consistent real mailbox status, avatar/menu on all pages.
- Risk: users see wrong mailbox state and cannot reach admin/history/logout
  reliably from business pages.
- Fix: protected shell loads session profile + mailbox status server-side and
  passes real user email/role/initial/default mailbox/reauth state to TopBar;
  menu includes account info, history, mailbox management, admin (if ADMIN),
  sign out.
- Acceptance: structural test that no page hardcodes `emailStatus="none"`;
  Preview check with a test account.

### P0-03 Invite activation state machine incomplete
- Files: `app/api/admin/users/route.ts`, `app/auth/callback/route.ts`,
  `lib/auth/session.ts`
- Current: invite creates profile `INVITED`; callback only exchanges the code
  and redirects home; `requireUser()` blocks only `DISABLED`, so an INVITED
  user with a session can call business APIs. Admin PATCH can also set
  `INVITED → ACTIVE` directly, bypassing password setup.
- PRD: §4 — `INVITED → ACTIVE → DISABLED`, `DISABLED → ACTIVE`; invited users
  must complete first activation; disabled users blocked; audit sensitive ops.
- Risk: unactivated accounts gain business access; account lifecycle is not
  trustworthy.
- Fix: `requireUser()` requires `ACTIVE`; callback routes INVITED users to
  `/auth/set-password`; activation page sets the password via Supabase Auth,
  then `POST /api/auth/activate` verifies the session server-side and flips
  `INVITED → ACTIVE` with an audit log; admin PATCH only allows
  `ACTIVE → DISABLED` and `DISABLED → ACTIVE` (plus disabling an INVITED
  account), never direct activation.
- Acceptance: unit tests for transition rules; Supabase test-project invite
  flow VERIFIED later (external blocker).

### P0-04 Bulk queue reliability
- Files: `lib/email/queue/process.ts`,
  `app/api/campaigns/[id]/start/route.ts`,
  `app/api/internal/process-queue/route.ts`,
  `supabase/migrations/0001_init.sql`, `vercel.json`, `docs/DEPLOYMENT.md`
- Current: claim sets `PROCESSING` with no lease/owner/expiry; a crashed or
  timed-out worker leaves rows in `PROCESSING` forever. Retryable failures go
  straight back to `QUEUED` with no backoff or `next_attempt_at`. Start
  processes at most 10×20 recipients in `after()`; `vercel.json` has no cron,
  so a 500-recipient campaign can stall. No retry-failed endpoint.
- PRD: §7/§8, BULK-01..14 — reliable background sending, idempotency,
  ACCEPTED never resent, UNKNOWN never blindly resent, cancellation only for
  unsent jobs, provider-limit respect.
- Risk: stuck campaigns, duplicate sends after ambiguous crashes, provider
  throttling storms.
- Fix: migration `0002_queue_lease_history.sql` adds `lease_expires_at`,
  `locked_by`, `next_attempt_at`, `last_attempt_at`; claim function recovers
  expired leases as `UNKNOWN` (the provider may already have accepted; never
  auto-resend), claims only due `QUEUED` rows atomically with a lease;
  exponential backoff with a longer delay on rate-limit errors; drain loop
  with a time budget; daily Vercel Cron safety net in `vercel.json` (Hobby
  plan limit) plus documented Pro/external-scheduler option; retry-failed
  endpoint that requeues only `FAILED` rows.
- Acceptance: unit tests for backoff; SQL reviewed; integration test on a
  Supabase test project still required for VERIFIED.

### P0-05 Email history incompleteness
- Files: `lib/email/queue/process.ts`, `app/api/campaigns/[id]/cancel/route.ts`,
  `app/api/history/route.ts`, `supabase/migrations/0001_init.sql`
- Current: only ACCEPTED bulk recipients get an `email_messages` row. FAILED,
  UNKNOWN and CANCELLED recipients exist only in `email_recipients`, while
  history reads `email_messages`, so they are invisible. No unique constraint
  on `email_messages.recipient_id`, so duplicate history rows are possible.
- PRD: §10 — complete, traceable history for every recipient and status.
- Risk: users cannot see or act on failures; audit trail incomplete.
- Fix: upsert one history row per recipient for every terminal/retry outcome
  (ACCEPTED/FAILED/UNKNOWN/CANCELLED), unique index on `recipient_id`,
  cancellation writes history rows, history API unchanged in shape.
- Acceptance: code + migration review; integration verification pending DB.

### P0-06 Progress docs contradict reality
- Files: `docs/PROGRESS.md`, `docs/RISKS.md`
- Current: both still say GitHub/Vercel not connected, no repo/PR, although
  repo, PR #2, Issue #1 and the Vercel project exist.
- PRD/V2: progress must match facts with the status vocabulary above.
- Fix: rewrite both from verified state; update after every phase.
- Acceptance: no stale "not connected" claims.

### P1 findings
1. **Microsoft ID token not signature-validated**
   (`app/api/email-accounts/oauth/microsoft/callback/route.ts`):
   `decodeJwtPayload` trusts claims without verifying signature/issuer/
   audience/nonce. Fix: validate via Microsoft OIDC discovery/JWKS or fetch
   the profile from Microsoft Graph `/me` with the access token and use that
   as the identity source. Status: IMPLEMENTED_BUT_NOT_VERIFIED until tested
   with a real Microsoft test account.
2. **OAuth PKCE**: check Microsoft/Google flows against current official
   docs; add PKCE where applicable. State verification already exists.
3. **Refresh-token rotation**: verify rotated refresh tokens are persisted on
   every refresh (`lib/email/providers/oauth.ts`).
4. **Visual acceptance**: no screenshots at 1440×900 / 1280×800 / 768 / 390;
   homepage cannot be claimed restored. BLOCKED on browser/Preview + repo
   copy of the design reference.
5. **AI rate limit is in-process** (`lib/rate-limit/`): per-instance on
   Vercel; move to DB-backed limiting if abuse appears.
6. **XLSX import**: not supported; CSV only. Keep unless a maintained safe
   parser is approved.
7. **Long client page components**: bulk/AI pages are large; split only when
   touching them, no cosmetic rewrite.

### P2 findings
1. `docs/screenshots/` empty; add `.gitkeep` and a screenshot checklist.
2. README/HANDOFF/DEPLOYMENT must be re-synced after P0 fixes.
3. Add integration/E2E test scaffolding once a Supabase test project exists.

## 4. Security review summary
Present and unit-tested where noted: server-side session/role/ownership
checks, RLS with no client policy on `email_credentials`/`suppression_entries`/
`audit_logs`, AES-256-GCM credential encryption, OAuth state verification,
SMTP SSRF guard, upload size/magic checks, anti-fabrication AI prompt, bulk/
DeepSeek isolation. Gaps are P0-01, P0-03 and P1-1 above. No real secrets were
found committed; `.env.example` contains placeholders only. SEC-08..SEC-14
require a configured test environment for VERIFIED status.

## 5. Deployment state
Vercel project `recruit-mail` (Hobby team) linked to
`Jasper-William/recruit-mail-`, production branch `main`. No Preview
deployment, no production deployment (the one production-target attempt was
canceled), no custom domain, no env vars set. Preview must use a separate
Supabase test project and test mailboxes only.

## 6. Fix priority and order
1. Phase 1 (P0-01/02/03): page guard, real header state, activation machine.
2. Phase 2 (P0-04/05): queue lease/backoff/recovery, history completeness,
   retry-failed, cron safety net, migration 0002.
3. P0-06 docs truthfulness with every phase.
4. GitHub: 22 module issues + 6 P0 bug issues; commits per module; PR #2
   stays draft, never merged without acceptance.
5. Phase 3 visual: screenshots at four widths vs design reference.
6. Phase 4 real integrations (external accounts required).
7. Phase 5 integration/E2E/security tests on test environment.
8. Phase 6 Vercel Preview only. Phase 7 final acceptance; production only on
   explicit product-owner approval.
