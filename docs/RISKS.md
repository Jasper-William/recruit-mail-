# Risks

Last updated: 2026-12-12 (V2.0 correction round).

| Risk | Probability | Impact | Status | Mitigation | Owner action |
|---|---|---|---|---|---|
| Supabase not provisioned | Confirmed | Auth/DB/queue cannot be VERIFIED | BLOCKED | Migrations 0001+0002 and code ready | Create test project, run migrations, set env vars |
| Design reference not in GitHub repo | Confirmed | Visual acceptance cannot reference repo copy | BLOCKED | Local owner-supplied copy kept; no substitute image | Approve a route to add the PNG to the repo |
| No screenshot acceptance yet | Confirmed | Homepage fidelity unproven | BLOCKED | Structure/copy implemented per PRD §3 | Browser/Preview screenshots at 4 widths |
| DeepSeek key missing | Confirmed | AI generation not VERIFIED | BLOCKED | Client + unit tests ready | Add DEEPSEEK_API_KEY in secure env |
| Microsoft/Google OAuth apps not registered | Confirmed | Outlook/Gmail not VERIFIED | BLOCKED | PKCE + provider-API identity + setup guides | Register apps, redirect URIs, secrets in env |
| Google sensitive-scope verification | Medium | Gmail limited to test users | Open | Minimal `gmail.send` scope | Complete Google verification before external users |
| Vercel Hobby cron is daily only | Confirmed | Backoff/stalled queue drains slowly without traffic | Open | `after()` drain (50s budget) + daily cron safety net in `vercel.json` | Pro cron (per-minute) or external scheduler with CRON_SECRET before large batches |
| Expired queue lease becomes UNKNOWN | By design | Ambiguous sends need manual review, never auto-resent | Open | Prevents duplicate sends; visible in history + bulk UI | Review UNKNOWN rows before any manual resend |
| AI rate limit DB migration pending | Confirmed | Until migration 0004 runs, limiter is per-instance memory fallback | Open | Code falls back safely; DB claim is atomic once applied | Run supabase/migrations/0004_ai_rate_limit.sql in Supabase, then re-test AI generation |
| XLSX import not yet verified with a real file | Medium | Parser edge cases (merged cells, odd headers) unproven | Open | read-excel-file, row-parsing unit tests, 2MB/10000-row caps | Test with a real candidate-list .xlsx on Preview |
| Provider sending limits | High | Throttling/429 | Open | Per-recipient jobs, exponential backoff, longer rate-limit delay | Confirm limits with mailbox provider |
| Repo name has trailing hyphen (`recruit-mail-`) | Confirmed | Cosmetic; Vercel project name is `recruit-mail` | Accepted by owner | Kept as-is by owner decision | Rename in GitHub Settings if desired (before more integrations) |
| Function region change not deployed | Confirmed | Latency improvement unproven; Hobby may restrict regions | Open | vercel.json pins sin1; rollback is removing the key | After next deployment, confirm function region + measure page/API latency from China; confirm Supabase region (SG vs Tokyo) |
| Invite email delivery not verified | Confirmed | Colleagues may not receive/activate invites | Open | Resend-invite + audit; config documented in DEPLOYMENT.md | Set Supabase Site URL/Redirect URLs, disable public sign-ups, custom SMTP for auth mail, then invite a test colleague |
| Google client secret exposed in screenshot | Confirmed | Secret must be rotated | Open | Noted in PROGRESS.md | Rotate secret in Google Cloud, update Vercel env, redeploy |
