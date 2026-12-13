# Handoff

Last updated: 2026-12-13 (V1.1.0 finalization audit). Status vocabulary:
IMPLEMENTED != TESTED != VERIFIED != ACCEPTED. See
`docs/V1_1_FINAL_AUDIT.md`, `docs/V1_1_TEST_REPORT.md`,
`docs/V1_1_VISUAL_ACCEPTANCE.md`, `docs/V1_1_RELEASE_CHECKLIST.md`.
Release status: **NOT READY** (bulk queue P0 fix awaiting deploy +
real re-test; see checklist).

## What exists
Full Next.js codebase: homepage (two glass cards, Liquid Glass), login,
bulk-send, ai-send, email-accounts, history, admin users, invite
confirm/set-password/invalid pages; APIs for AI draft, single send,
campaigns + Postgres queue (lease/backoff/UNKNOWN recovery, sync drain
+ self-heal), email accounts (SMTP + Outlook/Gmail OAuth with PKCE and
provider-API identity), history (incl. FAILED/UNKNOWN/CANCELLED),
admin invite/resend/activation/disable, file extraction; Supabase
migrations 0001-0004 (0004 not yet executed); 85 unit tests, 4 E2E;
25 screenshots at 4 widths in `docs/screenshots/` (local; binary
GitHub upload blocked).

## Verified in real environment (Preview)
Admin login, DeepSeek JD+resume draft, Gmail connect + single send +
history, invite email + activation in QQ Mail and Gmail, Preview READY
on sin1 (owner-confirmed faster). Supabase test project configured
(URL Configuration, interim Gmail SMTP, Chinese invite template);
migrations 0001-0003 executed.

## Blocked / next, in order
1. Deploy bulk queue fix `b251bfb` to Preview; re-run 2-recipient bulk
   test (P0: campaign stuck PROCESSING/QUEUED, worker never claimed).
2. Owner: run migration 0004 SQL; re-test AI generation.
3. Rotate exposed Google client secret; redeploy; re-test Gmail.
4. Owner visual ACCEPTED decision; update PR #2/issues (Draft, do not
   merge without approval).
5. Domain `linktalent.work` purchased, unbound; bind only in the
   agreed acceptance/merge order. Production only on explicit approval.
6. Outlook OAuth BLOCKED (no Microsoft tenant); SMTP mailbox and
   cross-user isolation not yet real-verified.

## First admin
Already created and verified on the test project. Admins create/invite
all other users in `/admin/users`. INVITED users must complete password
setup; server-side activation moves them to ACTIVE.

## Not done / not claimed
No production deployment/domain, bulk sending NOT VERIFIED, Outlook
BLOCKED, SMTP/cross-user/XLSX-real-file not verified, visual ACCEPTED
pending. Bulk sending never calls DeepSeek; AI drafts only, human sends.
