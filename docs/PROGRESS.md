# Development Progress

Last updated: 2026-12-12. Status vocabulary: NOT_STARTED / IN_PROGRESS /
BLOCKED / IMPLEMENTED / TESTED / VERIFIED / ACCEPTED.
IMPLEMENTED ≠ TESTED ≠ VERIFIED ≠ ACCEPTED.

## Current phase
V2.0 correction round. Phase 0 audit done; Phase 1 (auth/header/activation)
and Phase 2 (queue lease/history) P0 fixes implemented and unit-tested.
Real integrations and visual acceptance remain BLOCKED on external setup.

## Verified facts
- GitHub repo `Jasper-William/recruit-mail-` (private, default branch `main`
  at `d2e137c`), development branch `feature/full-stack-v1`.
- Draft PR #2 open (do not merge without acceptance). Issue #1 is the epic;
  the 22 module issues + P0 bug issues are NOT yet created — creation and
  pushing this round await the owner's approval route (each GitHub write
  needs separate approval). Correction commits are local only so far.
- Vercel project `recruit-mail` created and linked to the repo. No Preview
  deployment yet; one production-target deployment attempt was canceled
  before READY. No domain switched, no env vars set.
- `docs/DESIGN_REFERENCE.png` exists locally (owner-supplied) but is not yet
  in the GitHub repo (binary snapshot limitation). `docs/screenshots/` is
  empty; homepage visual acceptance is BLOCKED, not done.
- Supabase, DeepSeek, Microsoft and Google apps are not provisioned; no real
  Auth/DB/AI/mailbox integration is VERIFIED.

## Completed this round (local commits on feature/full-stack-v1)
- `docs: add product alignment audit` — `docs/PRODUCT_ALIGNMENT_AUDIT.md`
- `fix: protect business pages and load real header state` (P0-01/P0-02):
  server page guard on homepage + all business pages, `/login` redirects
  ACTIVE users, real user/mailbox state in header on every page.
- `fix: activate invited users after verified password setup` (P0-03):
  INVITED users cannot use APIs/pages, callback routes to
  `/auth/set-password`, server-side activation with audit, admin cannot
  directly activate invited accounts.
- `fix: recover stale processing email jobs and complete history`
  (P0-04/P0-05): migration `0002_queue_lease_history.sql` (lease, backoff,
  expired-lease → UNKNOWN, one history row per recipient), drain loop with
  time budget, retry-failed endpoint + UI, daily cron safety net.
- `fix: verify mailbox identity via provider APIs with PKCE` (P1):
  Microsoft identity from Graph `/me` (no unverified ID-token claims),
  Google `email_verified` check, PKCE for both, refresh-token rotation
  persisted encrypted.

## Feature status
| Area | Status |
|---|---|
| Homepage / login / bulk / AI / accounts / history / admin UI | IMPLEMENTED (not screenshot-verified) |
| Page + API auth, activation state machine | IMPLEMENTED, unit TESTED; Supabase flow not VERIFIED |
| DB schema + RLS (0001) / queue lease (0002) | IMPLEMENTED; never executed on real Supabase |
| Bulk queue + history completeness | IMPLEMENTED, unit TESTED; integration not VERIFIED |
| DeepSeek generation | IMPLEMENTED_BUT_NOT_VERIFIED |
| Outlook / Gmail / SMTP | IMPLEMENTED_BUT_NOT_VERIFIED |
| Vercel Preview | NOT_STARTED (project linked only) |
| Production | NOT_STARTED (owner approval required) |

## Latest tests (2026-12-12, this round)
- `npm run lint` — pass (0 errors, 0 warnings)
- `npm run typecheck` — pass
- `npm test` — 6 files, 30 tests passed
- `npm run build` — pass (27 routes)
- Runtime check (production server, no Supabase configured): `GET /`,
  `/bulk-send`, `/ai-send`, `/email-accounts`, `/history`, `/admin/users`
  all return `307` to `/login` (SEC-01); `GET /login` 200;
  `GET /api/history` returns `CONFIG_MISSING` (no mock success);
  `GET /api/health` reports all integrations unconfigured.

## Next actions
1. Push this round to `feature/full-stack-v1`, update PR #2, create issues.
2. Owner: create Supabase test project, run migrations 0001+0002, set env
   vars securely, create first ADMIN, invite a test user.
3. Screenshot acceptance at 1440×900 / 1280×800 / 768 / 390 vs design
   reference; add `docs/DESIGN_REFERENCE.png` to the repo.
4. DeepSeek key + Microsoft/Google OAuth apps; test mailboxes only.
5. Vercel Preview (test env only), then final acceptance. Production only
   on explicit owner approval.


## 2026-12-12 evening update (Phase 3/5/6 partial)
- Issues #3-#30 created (22 modules + 6 P0). Correction code pushed to
  feature/full-stack-v1 as db7d29c; PR #2 updated, still Draft.
- Playwright E2E added with a local Supabase test double (not real
  integration): 4 tests passed, incl. SEC-01 redirects and login->home.
- 25 screenshots captured at 1440x900/1280x800/768x1024/390x844 in
  docs/screenshots/ (local; binary upload to GitHub still blocked).
  Review notes: docs/SCREENSHOT_ACCEPTANCE.md. Mobile brand/tab wrap and
  orb strength fixed, screenshots regenerated.
- Vercel Preview deployment READY from db7d29c:
  https://recruit-mail-9a7f0ntwy-link-bd09.vercel.app
  (target: preview/null). It is behind Vercel Deployment Protection, so
  unauthenticated checks see the Vercel login wall. No env vars set, so
  business features remain unconfigured there.
- lint/typecheck pass; unit tests 30/30 pass.
- Still BLOCKED on owner/external: Supabase test project, DeepSeek key,
  Microsoft/Google OAuth apps, test mailboxes, visual ACCEPTED decision,
  binary upload route for design reference + screenshots, production
  approval.

## 2026-12-12 Supabase test project provisioned
- Owner created Supabase test project and ran migrations 0001+0002 in the
  SQL Editor (owner-confirmed).
- Vercel Preview env vars set (Preview only): NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY (publishable key),
  SUPABASE_SERVICE_ROLE_KEY (secret key), TOKEN_ENCRYPTION_KEY and
  CRON_SECRET (generated, sensitive). No values in repo/chat.
- Next: redeploy Preview, create first ADMIN, verify auth/invite/RLS.
- Owner ran grants migration 0003 and created first ADMIN (ACTIVE);
  real Supabase login on Vercel Preview verified by owner screenshot
  2026-12-12: homepage renders with real user initial and mailbox status.
  Auth is now VERIFIED for admin login; invite/RLS cross-user still pending.
- Stable Preview branch alias set as NEXT_PUBLIC_APP_URL for OAuth/invite
  redirects: recruit-mail-git-feature-full-stack-v1-link-bd09.vercel.app
