# Recruit Mail V1.1.0 Final Audit

> 历史文档（审计/验收证据）。当前状态以 `docs/PROJECT_OVERVIEW.md` 为准（2026-12-14）。

Date: 2026-12-13. Branch: `feature/full-stack-v1`. Scope: audit + docs +
test re-run only; no new features, no UI redesign, no production changes,
PR #2 not merged.

Status vocabulary: IMPLEMENTED / TESTED / VERIFIED (real environment) /
ACCEPTED (product owner) / BLOCKED / NOT_STARTED.
IMPLEMENTED ≠ TESTED ≠ VERIFIED ≠ ACCEPTED.

## Verified facts (real environment, 2026-12-13)

- Vercel Preview READY at the stable branch alias
  `recruit-mail-git-feature-full-stack-v1-link-bd09.vercel.app`, function
  region sin1; owner confirmed it is much faster. Vercel Deployment
  Protection was disabled by owner decision so invite links/logo load;
  the product's own login remains the access control.
- Supabase test project configured: Auth URL Configuration, custom SMTP
  (interim Gmail sender), Chinese invite email template.
- Invite flow VERIFIED end-to-end in QQ Mail and Gmail: formal HTML
  email, logo, scanner-proof confirm page, set-password activation.
- Admin login VERIFIED; DeepSeek JD+resume draft generation VERIFIED;
  Gmail OAuth connect + real single send + history VERIFIED.
- Migrations 0001–0005 executed on the test project, including 0004
  (AI rate limit); AI generation re-tested and passed after 0004
  (2026-12-13).
- Owner visual ACCEPTED recorded 2026-12-13.
- Owner explicitly accepted for V1.1.0 delivery: Outlook OAuth BLOCKED
  (no Microsoft tenant / foreign bank card) and the interim Gmail SMTP
  sender for auth mail.
- Google client secret was exposed in a screenshot; owner explicitly
  decided not to rotate it now and accepted the risk, to be rotated
  before formal external sales.
- Domain `linktalent.work` purchased and added to the Vercel project
  bound to the `feature/full-stack-v1` branch; DNS configuration by the
  owner is in progress, callbacks/template not yet switched.
- Release status: **READY WITH ACCEPTED RISKS** (see checklist).

## Module status

| Module | Status | Evidence / gap |
|---|---|---|
| Frontend pages (home/login/bulk/AI/accounts/history/admin/invite/confirm/set-password) | IMPLEMENTED, TESTED, **ACCEPTED** | 25 screenshots at 4 widths; owner visual ACCEPTED 2026-12-13 |
| Authentication / session / page guards | IMPLEMENTED, TESTED, VERIFIED | Admin login + invite activation on Preview; SEC matrix partially verified |
| Admin invite/resend/disable/restore | IMPLEMENTED, TESTED, VERIFIED (invite+resend+activation) | Disable/restore + cross-user isolation not yet real-verified |
| Database schema/RLS/grants/RPC (0001–0005) | IMPLEMENTED, VERIFIED (test project) | Anon denied; ordinary-user cross-read not yet real-verified |
| AI rate limit (0004) | IMPLEMENTED, TESTED, **VERIFIED** | Migration 0004 executed 2026-12-13; AI generation re-tested and passed |
| Gmail OAuth + send | IMPLEMENTED, TESTED, VERIFIED | Refresh/revoke/reauth not yet verified; exposed client secret not rotated by owner decision (accepted risk, rotate before external sales) |
| Outlook OAuth | IMPLEMENTED, TESTED, BLOCKED (**owner-accepted**) | No Microsoft tenant; never real-verified; accepted for V1.1.0 delivery 2026-12-13 |
| SMTP accounts | IMPLEMENTED, TESTED | No real SMTP mailbox verified yet |
| Single send | IMPLEMENTED, TESTED, VERIFIED (Gmail) | ACCEPTED ≠ delivered, labelled as such |
| Bulk queue | IMPLEMENTED, TESTED, **VERIFIED** | 2026-12-13 real 2-recipient campaign (QQ + Outlook) completed, provider accepted 2, owner confirmed independent receipt + history (see P0-1, closed) |
| CSV/XLSX import | IMPLEMENTED, TESTED | Real .xlsx file not yet verified on Preview |
| Resume parsing (PDF/DOCX/TXT) | IMPLEMENTED, TESTED | Real-file matrix incomplete |
| DeepSeek generation | IMPLEMENTED, TESTED, VERIFIED (JD+resume; re-tested after 0004) | JD-only/resume-only/injection/timeout matrix incomplete |
| History | IMPLEMENTED, TESTED, VERIFIED (single + bulk accepted) | Bulk FAILED/UNKNOWN/CANCELLED history not real-verified |
| Security headers/CSP/upload validation | IMPLEMENTED, TESTED | CSP connect-src fix 2026-12-13 (see below) |
| Audit logging | IMPLEMENTED, TESTED | Real audit rows not inspected yet |
| Vercel Preview | VERIFIED READY | Production NOT_STARTED, owner approval required |
| Visual acceptance | TESTED (screenshots), **ACCEPTED** | Owner ACCEPTED 2026-12-13; design reference PNG not in GitHub repo (binary limit) |

## P0 issues

None open. P0-1 below is closed with real-environment evidence.

### P0-1 Bulk queue real send stuck — CLOSED / VERIFIED (2026-12-13)
Owner bulk-sent to 2 recipients (QQ + Outlook). Database showed campaign
PROCESSING, recipients QUEUED with attempt_count=0 and no error, history
empty: the worker never claimed the rows. Root cause proven in the real
environment: migration 0002 revoked execute on
`claim_email_recipients(integer, text, integer)` from
public/anon/authenticated but never granted it to `service_role`, so
every claim RPC from the server worker was rejected by the database.
The `after()` drain also failed invisibly, repeat start returned early
without draining, and refreshing the bulk page lost campaign status.

Fixes: commit `b251bfb` (start route drains synchronously within a 25s
budget; repeat start and campaign GET self-heal by draining due rows;
drain failures log only an error code; bulk page restores the last
campaign from localStorage and resumes polling), deployed to Preview;
migration `0005_claim_grant.sql` (commit `1a77e6d`) grants execute to
`service_role`, and the owner executed the grant on the test database.
Atomic claim, lease, UNKNOWN-never-resent and ACCEPTED-never-resent
semantics unchanged.

Re-verification 2026-12-13: the stuck 2-recipient campaign (QQ +
Outlook) was claimed and completed — provider accepted 2, failed 0,
pending 0 — and the owner confirmed independent receipt in both
mailboxes and the history records. **Bulk sending is VERIFIED; P0-1
closed.**

## P1 issues

1. ~~Migration 0004~~ Done 2026-12-13: executed; AI generation
   re-tested and passed.
2. Google client secret exposed in screenshot: owner explicitly
   decided not to rotate now and accepted the risk (2026-12-13);
   rotate before formal external sales.
3. Outlook OAuth BLOCKED (no tenant): product cannot claim Outlook
   support as verified; owner explicitly accepted this for V1.1.0
   delivery; revisit with a company Microsoft tenant.
4. SMTP product connection never real-verified with a test mailbox.
5. Cross-user data isolation (SEC-03..SEC-07, SEC-14 authenticated
   case) not yet verified with two real accounts.
6. Gmail refresh-token rotation/revoke/reauth/disconnect unverified.
7. Hobby daily cron: large/backoff queue draining depends on traffic
   (start/GET self-heal) until Pro cron or an external scheduler.
8. Interim Gmail SMTP sender for auth mail: owner explicitly accepted
   for V1.1.0 delivery; replace with company email when found.
   Supabase invite template must be re-pasted after the Gmail-button
   template update for first-invite emails.

## P2 issues

1. Design reference and screenshots are binary and not in the GitHub
   repo (visual ACCEPTED recorded 2026-12-13 despite this).
2. Domain `linktalent.work` purchased and added to the Vercel project
   bound to `feature/full-stack-v1`; owner DNS configuration in
   progress. After DNS takes effect, switch env/Supabase/Google
   callbacks and the invite template logo URL to the domain.
3. AI matrix incomplete (JD-only, resume-only, tones/languages,
   invalid JSON, timeout, prompt injection) in the real environment.
4. XLSX merged-cell/odd-header edge cases unverified with a real file.
5. Long client page components; split only when touched.

## Small fix made during this audit

E2E initially failed 3/4: CSP `connect-src` blocked the local Supabase
test double, so login could not complete. `next.config.mjs` now also
allows the configured `NEXT_PUBLIC_SUPABASE_URL` origin (also correct
for self-hosted Supabase). Commit `88fb512`; E2E then passed 4/4 and
screenshots were regenerated.

## External dependencies / release blockers

Release status: **READY WITH ACCEPTED RISKS**. Accepted by the owner
on 2026-12-13: Outlook BLOCKED, interim Gmail SMTP sender, and not
rotating the exposed Google client secret (rotate before formal
external sales). Remaining path: owner DNS for `linktalent.work`
takes effect → switch callbacks/template to the domain → update
PR #2 → owner approves merge/production separately. Outlook remains
BLOCKED and must be disclosed, not hidden.
