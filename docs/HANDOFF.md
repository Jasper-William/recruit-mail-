# Handoff

Last updated: 2026-12-14. **Read `docs/PROJECT_OVERVIEW.md` first** — it is
the current single source for product, status, frontend/UI, backend APIs,
data/queue, security, env vars, dev/test/deploy, limits and next steps.
Status vocabulary: IMPLEMENTED != TESTED != VERIFIED != ACCEPTED.

## Current state in one paragraph
V1.1.0 merged to `main`, production live at https://linktalent.work
(Vercel `recruit-mail`, sin1), brand Link-HR 邮件工作平台 with the 02
tech-flower logo, visual ACCEPTED, release READY WITH ACCEPTED RISKS,
colleague-trial phase. Migrations 0001-0005 executed. 85 unit tests,
E2E 4/4, lint/typecheck/build pass. Local branch `feature/full-stack-v1`
tracks main content; push production changes to `main`; branch deletion
pending owner manual action. Binary PNGs cannot go through the snapshot
push channel (brand images via base64 routes, icon via embedded SVG).

## Verified (real environment)
Admin login; invite end-to-end QQ + Gmail (formal HTML, logo,
scanner-proof confirm, set-password activation) incl. domestic
new-domain retest; DeepSeek JD+resume draft (re-tested after migration
0004); Gmail connect + single send + history; bulk queue 2-recipient
real send (after 0005 grant fix); production domain loads fast in China.

## Accepted risks / blocked
Outlook BLOCKED (no Microsoft tenant); interim personal-Gmail sender
for invites; Google OAuth Testing state (test users only, ~7-day auth
expiry); exposed Google client secret not rotated by owner decision
(rotate before external sales); SMTP/cross-user/XLSX-real-file not
real-verified; Hobby daily cron.

## Open right now
1. 2026-12-14 resend-invite not received at 163 + Gmail despite
   "sent" (provider accepted; delivery/filtering under investigation).
   Fallback "admin copy invite link" awaiting owner decision.
2. Invite link expiry: set Supabase Email OTP Expiration to 21600s.
3. Trial observation; add colleague Gmails to Google test users.
4. Company email sender + SPF/DKIM/DMARC when mailbox found.

## Hard rules (see AGENTS.md)
Two core scenarios only; bulk never calls AI; AI drafts only, human
sends; no public registration; server-side authorization; secrets
server-only, never in chat/Git/logs; ACCEPTED != delivered; UNKNOWN
never auto-resent; no real-candidate mail or destructive production
changes without owner approval.
