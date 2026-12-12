# Handoff

## What exists locally
Full Next.js codebase: homepage matching DESIGN_REFERENCE.png, login, bulk-send, ai-send, email-accounts, history, admin users; APIs for AI draft, single send, campaigns + Postgres queue, email accounts (SMTP + Outlook/Gmail OAuth), history, admin invite/disable, file extraction; Supabase migration with RLS; unit tests; docs.

## Blocked on owner accounts (in order)
1. Connect GitHub (select/create private `recruit-mail`) → push branch, open PR, create Issues.
2. Create Supabase project → run migration → set env vars → create first ADMIN profile (see below).
3. Connect Vercel → import repo → Preview deploy with Preview env vars.
4. Add DeepSeek API key to Vercel env.
5. Register Microsoft/Google OAuth apps → set redirect URIs + secrets → test with test mailboxes.

## First admin
Invite the admin email via Supabase Auth dashboard, then insert a profile row:
`insert into public.profiles (id,email,role,status) values ('<auth-user-uuid>','admin@example.com','ADMIN','ACTIVE');`
After that, admins create all other users in `/admin/users`.

## Not done / not claimed
No GitHub push, no Vercel deployment, no real OAuth/SMTP/DeepSeek calls, no production data — all pending the accounts above. XLSX import deferred (CSV works).
