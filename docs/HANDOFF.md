# Handoff

Last updated: 2026-12-12 (V2.0 correction round, Phase 0-2). Status
vocabulary: IMPLEMENTED != TESTED != VERIFIED != ACCEPTED. See
`docs/PROGRESS.md` and `docs/PRODUCT_ALIGNMENT_AUDIT.md` for evidence.

## What exists
Full Next.js codebase: homepage (structure/copy per PRD section 3; visual
acceptance BLOCKED — no browser screenshots yet, `docs/screenshots/` empty),
login, bulk-send, ai-send, email-accounts, history, admin users; APIs for AI
draft, single send, campaigns + Postgres queue (lease/backoff/UNKNOWN
recovery), email accounts (SMTP + Outlook/Gmail OAuth with PKCE and
provider-API identity checks), history (incl. FAILED/UNKNOWN/CANCELLED),
admin invite/activation/disable, file extraction; Supabase migrations
0001+0002 with RLS; unit tests (6 files, 30 tests, 2026-12-12); docs.

## Already done (do not redo)
- GitHub connected; private repo `Jasper-William/recruit-mail-` (trailing
  hyphen kept by owner decision); initial push `f2c7511`; Draft PR #2 open
  (do not merge/close without owner acceptance); Issue #1 epic exists.
- Vercel connected; project `recruit-mail` created and linked. No Preview
  deployment yet; one production-target attempt was canceled before READY.
  No domain switched, no env vars set.
- `docs/DESIGN_REFERENCE.png` exists locally (owner-supplied original) but
  is not yet in the GitHub repo (binary limitation). Do not substitute it.

## Blocked / next, in order
1. Owner approval route for GitHub writes: create 22 module issues + P0 bug
   issues (check remote first, no duplicates), push local correction
   commits to `feature/full-stack-v1`, update PR #2.
2. Owner: create Supabase test project, run migrations 0001+0002, set env
   vars via secure configuration (never secrets in chat), create first
   ADMIN, invite a test user.
3. Screenshot acceptance at 1440x900 / 1280x800 / 768 / 390 vs the design
   reference; add the PNG to the repo by an owner-approved route.
4. DeepSeek key + Microsoft/Google OAuth apps; test mailboxes only.
5. Vercel Preview (test environment only), then final acceptance.
   Production only on explicit owner approval.

## First admin
Invite the admin email via Supabase Auth dashboard, then insert a profile row:
`insert into public.profiles (id,email,role,status) values ('<auth-user-uuid>','admin@example.com','ADMIN','ACTIVE');`
After that, admins create all other users in `/admin/users`. INVITED users
must complete password setup; server-side activation moves them to ACTIVE.

## Not done / not claimed
No Vercel Preview, no real Supabase/DeepSeek/OAuth/SMTP verification, no
screenshot acceptance, no production data or domain. XLSX import deferred
(CSV works). Bulk sending never calls DeepSeek; AI drafts only, human sends.
