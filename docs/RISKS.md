# Risks

Last updated: 2026-12-13 (V1.1.0 finalization audit).

| Risk | Probability | Impact | Status | Mitigation | Owner action |
|---|---|---|---|---|---|
| Supabase test project provisioned; migration 0004 pending | Confirmed | AI rate limit memory fallback until 0004 runs | Open | Migrations 0001-0003 executed; code fallback | Owner runs 0004 SQL, re-test AI generation |
| Design reference not in GitHub repo | Confirmed | Visual acceptance cannot reference repo copy | BLOCKED | Local owner-supplied copy kept; no substitute image | Approve a route to add the PNG to the repo |
| Visual ACCEPTED pending | Confirmed | Release cannot claim visual acceptance | Open | 25 screenshots at 4 widths, regenerated 2026-12-13 | Owner records ACCEPTED or deviations |
| DeepSeek verified for JD+resume only | Medium | Other modes/matrix unproven | Open | Real generation verified 2026-12-12 | Run remaining AI matrix on Preview |
| Outlook OAuth blocked (no Microsoft tenant) | Confirmed | Outlook cannot be claimed verified | BLOCKED | Gmail verified; Outlook code + PKCE ready | Company tenant route, then real verification |
| Google sensitive-scope verification | Medium | Gmail limited to test users | Open | Minimal `gmail.send` scope | Complete Google verification before external users |
| Vercel Hobby cron is daily only | Confirmed | Backoff/stalled queue drains slowly without traffic | Open | `after()` drain (50s budget) + daily cron safety net in `vercel.json` | Pro cron (per-minute) or external scheduler with CRON_SECRET before large batches |
| Expired queue lease becomes UNKNOWN | By design | Ambiguous sends need manual review, never auto-resent | Open | Prevents duplicate sends; visible in history + bulk UI | Review UNKNOWN rows before any manual resend |
| AI rate limit DB migration pending | Confirmed | Until migration 0004 runs, limiter is per-instance memory fallback | Open | Code falls back safely; DB claim is atomic once applied | Run supabase/migrations/0004_ai_rate_limit.sql in Supabase, then re-test AI generation |
| XLSX import not yet verified with a real file | Medium | Parser edge cases (merged cells, odd headers) unproven | Open | read-excel-file, row-parsing unit tests, 2MB/10000-row caps | Test with a real candidate-list .xlsx on Preview |
| Provider sending limits | High | Throttling/429 | Open | Per-recipient jobs, exponential backoff, longer rate-limit delay | Confirm limits with mailbox provider |
| Repo name has trailing hyphen (`recruit-mail-`) | Confirmed | Cosmetic; Vercel project name is `recruit-mail` | Accepted by owner | Kept as-is by owner decision | Rename in GitHub Settings if desired (before more integrations) |
| Preview region sin1 verified faster | Confirmed | — | Closed | Owner confirmed much faster 2026-12-13 | None |
| Invite delivery verified; interim Gmail SMTP sender | Confirmed | Sender not yet company domain | Open | QQ+Gmail invite activation verified 2026-12-13 | Replace SMTP with company email when found; re-paste updated template |
| Google client secret exposed in screenshot | Confirmed | Secret must be rotated | Open | Noted in PROGRESS.md | Rotate secret in Google Cloud, update Vercel env, redeploy |
| Bulk queue real send stuck (P0) | Confirmed 2026-12-13 | Bulk sending not verified; campaigns may stall | Open | Fix b251bfb: sync drain + self-heal + restore, unit tested | Deploy to Preview, re-run 2-recipient bulk test |
