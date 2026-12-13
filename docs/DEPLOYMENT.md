# Deployment

## Preview first
1. Repo already exists: private GitHub `Jasper-William/recruit-mail-` (trailing hyphen kept by owner decision), Draft PR #2 open — do not merge without owner acceptance. Push correction commits to `feature/full-stack-v1` only.
2. Vercel project `recruit-mail` already created and linked to the repo. No Preview deployment yet; do not connect a Production domain.
3. Set Preview environment variables from `.env.example` (separate Supabase project from Production).
4. Run `supabase/migrations/0001_init.sql` then `0002_queue_lease_history.sql` on the Preview database.
5. Register OAuth redirect URIs for the Preview URL (Microsoft/Google consoles).
6. Deploy Preview; verify build, login protection, `/api/health`, homepage on desktop/mobile.
7. Only send test mail to owner-approved test mailboxes.

## Queue draining
`/api/internal/process-queue` requires `Authorization: Bearer $CRON_SECRET`
(Vercel Cron sends it automatically when `CRON_SECRET` is set).
`vercel.json` includes a daily cron safety net (`0 3 * * *`), the maximum
frequency on the Hobby plan. Campaign start also drains the queue for up to
50 seconds via Next `after()`. Before large batches, upgrade to Vercel Pro
per-minute cron (`* * * * *`) or an external scheduler calling the endpoint
with the bearer secret. Rows in backoff (`next_attempt_at`) and expired
leases (recovered as UNKNOWN) are handled by the claim function.
On Hobby, use an external scheduler with the same header, or rely on `after()` batches for small campaigns.

## Production gate
Owner approval required for: production domain switch, production DB migration, real-candidate sending, paid plan upgrades. Output the PRD §19.4 checklist before requesting approval.

## Admin invite flow (owner-side Supabase config, NOT yet verified)
Code flow: admin invites in `/admin/users` (email + role) ->
`inviteUserByEmail` with `redirectTo = NEXT_PUBLIC_APP_URL + /auth/callback`
-> profile created as INVITED -> invitee clicks email link -> callback
routes INVITED users to `/auth/set-password` -> password set + server
activation -> ACTIVE. Admins can resend the invite for INVITED users,
disable, and restore accounts; all actions are audited.

Owner must configure in the Supabase dashboard (Authentication -> URL
Configuration) or invite links will fall back to the Site URL:
- Site URL: the stable Preview URL now, the production domain later.
- Redirect URLs: add `<NEXT_PUBLIC_APP_URL>/auth/callback`
  (Preview alias now; add the production domain callback when it exists).
- Disable public sign-ups (Authentication -> Providers -> Email) so only
  invited accounts can exist.
- Supabase's built-in auth email sender is rate-limited and meant for
  testing; configure custom SMTP in Supabase Auth settings before
  inviting many colleagues, or invite emails may be delayed/dropped.
- Invite links expire (Auth OTP expiry setting); admins can use
  "重发邀请" in `/admin/users` for still-INVITED users.
Status: IMPLEMENTED + unit TESTED only. Real invite email delivery and
activation have NOT been VERIFIED yet.

## Custom SMTP for auth email (owner-side config, NOT yet configured)
Goal: invite emails come from Recruit Mail instead of
`Supabase Auth <noreply@mail.app.supabase.io>`, with the Chinese
template in `docs/EMAIL_TEMPLATES.md`.

Owner steps in the Supabase dashboard (credentials are entered there
only — never paste SMTP passwords/authorization codes into chat,
issues, or this repo):
1. Prepare a sender mailbox the company controls (e.g. a dedicated
   company mailbox), enable SMTP, and generate its SMTP authorization
   code / app password in that mailbox's own settings.
2. Supabase Dashboard -> Authentication -> Emails / SMTP Settings:
   enable custom SMTP; fill host, port (465 SSL or 587 STARTTLS per
   the mailbox provider), username, password/authorization code,
   sender email, and sender name `Recruit Mail`.
3. Authentication -> Email Templates -> Invite user: replace subject
   and body with `docs/EMAIL_TEMPLATES.md` (keep
   `{{ .ConfirmationURL }}` untouched).
4. Also confirm Authentication -> URL Configuration: Site URL and
   Redirect URLs include `<NEXT_PUBLIC_APP_URL>/auth/callback`, or
   invite links fall back to the Site URL and will not open.
5. Re-send an invite to an owner-approved test mailbox and verify:
   sender shows Recruit Mail, Chinese template renders, link opens
   the invite-accept page, password setup activates the account.
Status: documented only. Custom SMTP, template replacement, and real
invite delivery/activation are NOT configured and NOT VERIFIED yet.
