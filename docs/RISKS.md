# Risks

Last updated: 2026-12-14. Current status summary: `docs/PROJECT_OVERVIEW.md`.
Release status: READY WITH ACCEPTED RISKS (V1.1.0 live at
https://linktalent.work, colleague trial phase).

| Risk | Probability | Impact | Status | Mitigation | Owner action |
|---|---|---|---|---|---|
| Resend-invite delivery failure (2026-12-14: 163 + Gmail show sent, not received) | Confirmed | Colleague onboarding blocked | Open, investigating | Code shows success only after provider accepts; check sender Sent folder/spam, plain-text test; do not repeatedly resend | Decide on admin copy-invite-link fallback; consider company-domain sender |
| Invite link expiry too short | Confirmed | Invitees miss the window | Open | Resend available | Set Supabase Email OTP Expiration to 21600s (6h) |
| Outlook OAuth blocked (no Microsoft tenant) | Confirmed | Outlook cannot be claimed verified | BLOCKED, accepted | Gmail verified; Outlook code + PKCE ready | Company tenant route, then real verification |
| Google OAuth in Testing state | Confirmed | Only test-user Gmails can connect (max 100); auth expires ~7 days, reconnect needed | Accepted for trial | Add each colleague Gmail to test users before onboarding | Sensitive-scope verification before external sales |
| Interim Gmail SMTP / personal Gmail sender for invites | Confirmed | Deliverability (QQ/163 filtering), sender not company domain | Accepted for V1.1.0 | Invite verified QQ+Gmail 2026-12-13 | Replace with company email; add SPF/DKIM/DMARC |
| Google client secret exposed in screenshot, not rotated | Confirmed | Secret compromise risk | Accepted by owner | Noted; rotate before formal external sales | Rotate in Google Cloud, update Vercel env, redeploy |
| SMTP mailbox connection not real-verified | Medium | SMTP path unproven | Open | Code: test-before-save, SSRF guard, encrypted credentials | Test with dedicated mailbox + app password |
| Cross-user isolation not double-account verified | Medium | RLS/ownership unproven end-to-end | Open | Server checks + RLS policies + unit tests | Two-account real test |
| XLSX import not verified with a real file | Medium | Parser edge cases unproven | Open | read-excel-file, unit tests, 2MB/10000-row caps | Test with a real candidate-list .xlsx |
| Vercel Hobby cron daily only | Confirmed | Backoff/stalled queue drains slowly without traffic | Open | Sync drain on start + self-heal on status GET + daily cron | Pro per-minute cron or external scheduler before large batches |
| Expired queue lease becomes UNKNOWN | By design | Ambiguous sends need manual review, never auto-resent | Open | Prevents duplicate sends; visible in history + bulk UI | Review UNKNOWN rows before any manual resend |
| Provider sending limits / filtering | High | Throttling, spam-folder placement | Open | Per-recipient jobs, backoff, small-batch guidance | Confirm limits; whitelist sender; domain auth |
| Design reference/screenshots not in GitHub repo | Confirmed | Visual reference unavailable in repo | BLOCKED | Local owner-supplied copies; brand images served via base64 routes | Approve a binary-upload route |
| Repo name trailing hyphen (`recruit-mail-`) | Confirmed | Cosmetic | Accepted by owner | Kept as-is | Rename only if desired |
| Browser tab title still Recruit Mail | Confirmed | Brand inconsistency | Open | Top bar/login already Link-HR 邮件工作平台 | Owner nod to change metadata title |
