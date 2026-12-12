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
| In-process AI rate limit | Medium | Limit is per-instance | Open | Provider limits + config | DB-backed limiter if abuse appears |
| XLSX import not enabled | Confirmed | Users must export CSV | Open | CSV supported, UI explains | Approve a maintained XLSX parser if needed |
| Provider sending limits | High | Throttling/429 | Open | Per-recipient jobs, exponential backoff, longer rate-limit delay | Confirm limits with mailbox provider |
| Repo name has trailing hyphen (`recruit-mail-`) | Confirmed | Cosmetic; Vercel project name is `recruit-mail` | Accepted by owner | Kept as-is by owner decision | Rename in GitHub Settings if desired (before more integrations) |
