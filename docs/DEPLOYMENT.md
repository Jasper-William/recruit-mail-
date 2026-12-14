# Deployment

## Current deployment (2026-12-14)
- Private GitHub repo `Jasper-William/recruit-mail-` (trailing hyphen kept
  by owner decision). PR #2 merged to `main` 2026-12-13; `main` is the
  production branch. Local work branch `feature/full-stack-v1` tracks main
  content — push production changes to `main`, feature branches get
  Vercel Previews. Branch deletion pending owner manual action.
- Vercel project `recruit-mail`, function region sin1 (Singapore).
  Production domain https://linktalent.work (DNS managed by Vercel;
  registrar nameservers switched to Vercel). Domain must point at the
  Production deployment, not a branch deployment, or invite links use
  the old build/env.
- Env vars (names in `.env.example` / PROJECT_OVERVIEW §8) are set for
  Production and Preview. `NEXT_PUBLIC_APP_URL=https://linktalent.work`;
  changing it requires a redeploy (build-time inlined).
- Migrations 0001-0005 executed on the Supabase project.
- Google OAuth redirect URIs include the production domain callback
  (old Preview callback retained). Microsoft not configured (BLOCKED).
- Only send test mail to owner-approved test mailboxes.

## Queue draining
`/api/internal/process-queue` requires `Authorization: Bearer $CRON_SECRET`
(Vercel Cron sends it automatically when `CRON_SECRET` is set).
`vercel.json` includes a daily cron safety net (`0 3 * * *`), the maximum
frequency on the Hobby plan. Campaign start drains the queue synchronously (25s budget) and status
GET self-heals by triggering a drain. Before large batches, upgrade to Vercel Pro
per-minute cron (`* * * * *`) or an external scheduler calling the endpoint
with the bearer secret. Rows in backoff (`next_attempt_at`) and expired
leases (recovered as UNKNOWN) are handled by the claim function.
On Hobby, use an external scheduler with the same header, or rely on start/status-triggered drains for small campaigns.

## Production gate
Owner approval required for: production domain switch, production DB migration, real-candidate sending, paid plan upgrades. Output the PRD §19.4 checklist before requesting approval.

## Admin invite flow (VERIFIED 2026-12-13 in QQ Mail and Gmail)
Code flow: admin invites in `/admin/users` (email + role) ->
`inviteUserByEmail` with `redirectTo = NEXT_PUBLIC_APP_URL + /auth/callback`
-> profile created as INVITED -> invitee clicks email link -> callback
routes INVITED users to `/auth/set-password` -> password set + server
activation -> ACTIVE. Admins can resend the invite for INVITED users,
disable, and restore accounts; all actions are audited.

Owner must configure in the Supabase dashboard (Authentication -> URL
Configuration) or invite links will fall back to the Site URL:
- Site URL: https://linktalent.work (configured 2026-12-13).
- Redirect URLs: add `<NEXT_PUBLIC_APP_URL>/auth/callback`
  (production domain callback configured; old Preview callback retained).
- Disable public sign-ups (Authentication -> Providers -> Email) so only
  invited accounts can exist.
- Supabase's built-in auth email sender is rate-limited and meant for
  testing; configure custom SMTP in Supabase Auth settings before
  inviting many colleagues, or invite emails may be delayed/dropped.
- Invite links expire (Auth OTP expiry setting); admins can use
  "重发邀请" in `/admin/users` for still-INVITED users.
Status: VERIFIED 2026-12-13. Supabase URL Configuration, interim Gmail
custom SMTP and the Chinese template are configured; formal HTML email,
logo, scanner-proof confirm page and set-password activation passed in
QQ Mail and Gmail. Re-paste the updated template for first-invite emails.

## Custom SMTP for auth email (interim Gmail sender configured; replace with company email when found)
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
Status: configured and VERIFIED 2026-12-13 (interim Gmail SMTP, sender
name Josiah Calloway, formal Chinese template, QQ + Gmail activation).
Replace with company email when found, then add SPF/DKIM/DMARC.
Note 2026-12-14: resend-invite showed sent but was not received at
163/Gmail — delivery/filtering under investigation (see RISKS.md).
