# Recruit Mail V1.1.0 Test Report

> 历史文档（审计/验收证据）。当前状态以 `docs/PROJECT_OVERVIEW.md` 为准（2026-12-14）。

Date: 2026-12-13. Branch: `feature/full-stack-v1`.
Automated results below were re-run in this audit, not copied from
history. Mock/test-double results are kept separate from real
environment verification.

## Automated tests (re-run 2026-12-13)

| Test | Result | Evidence |
|---|---|---|
| ESLint (`npm run lint`) | PASS, exit 0 | No errors/warnings |
| TypeScript (`npm run typecheck`) | PASS, exit 0 | `tsc --noEmit` clean |
| Unit tests (`npm test`) | PASS, 14 files / 85 tests | Vitest; includes 4 new bulk-queue-recovery tests |
| Build (`npm run build`) | PASS, exit 0 | 31 routes incl. `/auth/confirm`, `/api/logo` |
| Playwright E2E (`npm run test:e2e`) | PASS, 4/4 | Supabase test double only; see note below |

E2E note: the first run failed 3/4 (login could not reach the local
Supabase test double because CSP `connect-src` did not allow its
origin). Fixed in `next.config.mjs` (commit `88fb512`) by allowing the
configured Supabase origin; re-run passed 4/4 and regenerated the 25
screenshots. E2E covers SEC-01 unauthenticated redirects, login →
homepage two core entries, protected business pages, and screenshot
capture. It does **not** verify real Supabase/Gmail/DeepSeek.

No integration test suite against the real Supabase project exists yet;
that gap is recorded, not hidden.

## Real environment verification (Preview, owner-confirmed)

| Area | Result | Evidence |
|---|---|---|
| Admin login (real Supabase) | VERIFIED | Owner login on Preview, 2026-12-12 |
| DeepSeek JD+resume draft | VERIFIED | Editable draft, anti-fabrication warnings, no auto-send |
| Gmail OAuth connect | VERIFIED | Connected as default sender on Preview |
| Gmail single send + history | VERIFIED | Real mail received in owner Outlook; history recorded |
| Invite email + activation (QQ) | VERIFIED | Formal HTML, logo, confirm page, set password, 2026-12-13 |
| Invite email + activation (Gmail) | VERIFIED | After button/fallback-link fix, owner confirmed |
| Preview speed (sin1) | VERIFIED | Owner confirmed much faster after region change |
| Bulk queue real send | **VERIFIED** | 2026-12-13: 2 recipients (QQ + Outlook), campaign completed, provider accepted 2; owner confirmed independent receipt + history. Root cause was migration 0002 missing `service_role` grant on claim RPC; fixed by migration 0005 executed on test DB + self-healing drain `b251bfb` |
| Outlook OAuth | BLOCKED (owner-accepted) | No Microsoft tenant / foreign bank card; accepted for V1.1.0 delivery 2026-12-13 |
| SMTP mailbox send | NOT VERIFIED | No real SMTP test mailbox yet |
| Migration 0004 AI rate limit | **VERIFIED** | Executed 2026-12-13; AI generation re-tested and passed |
| Visual acceptance | **ACCEPTED** | Owner visual ACCEPTED recorded 2026-12-13 |
| Cross-user isolation | NOT VERIFIED | Needs two real accounts (SEC-03..SEC-07) |
| XLSX real-file import | NOT VERIFIED | Unit-tested only |

## Status summary

CODE COMPLETE for V1.1.0 scope; automated TEST COMPLETE (lint,
typecheck, 85 unit, build, 4 E2E). INTEGRATION VERIFIED for the areas
marked VERIFIED above, including bulk queue real send and migration
0004 with AI re-test (2026-12-13); visual ACCEPTED by the owner.
Outlook (BLOCKED, owner-accepted), SMTP and cross-user isolation are
explicitly not verified. Release status: **READY WITH ACCEPTED
RISKS** (accepted: Outlook BLOCKED, interim Gmail SMTP sender,
exposed Google client secret not rotated until before external
sales).
