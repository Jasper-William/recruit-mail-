# Risks

| Risk | Probability | Impact | Status | Mitigation | Owner action |
|---|---|---|---|---|---|
| GitHub not connected | Confirmed | Cannot push/PR/Issues | Blocked | Local git branch + commits ready | Connect GitHub and select/create `recruit-mail` repo |
| Vercel not connected | Confirmed | No Preview URL | Blocked | `vercel.json` + build verified locally | Connect Vercel, import repo |
| Supabase not provisioned | Confirmed | Auth/DB APIs return CONFIG_MISSING | Blocked | Migration + code ready | Create Supabase project, run migration, set env vars |
| DeepSeek key missing | Confirmed | AI generation unavailable | Blocked | Client + tests ready | Add DEEPSEEK_API_KEY in Vercel env |
| Microsoft/Google OAuth apps not registered | Confirmed | Outlook/Gmail connect unavailable | Blocked | OAuth code + setup guide ready | Register apps, set redirect URIs + secrets |
| Google sensitive-scope verification | Medium | Gmail limited to test users | Open | Minimal `gmail.send` scope | Complete Google verification before external users |
| Vercel cron frequency by plan | Medium | Queue drain delay for large batches | Open | `after()` batches + internal endpoint | Enable cron (Pro) or external scheduler with CRON_SECRET |
| In-process AI rate limit | Medium | Limit is per-instance | Open | Provider limits + config | Move to DB/Upstash limiter if abuse appears |
| XLSX import not enabled | Confirmed | Users must export CSV | Open | CSV supported, UI explains | Approve a maintained XLSX parser if needed |
| Provider sending limits | High | Throttling/429 | Open | Per-recipient jobs, retry only retryable, UNKNOWN no-resend | Confirm limits with mailbox provider |
