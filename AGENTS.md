# Recruit Mail — Agent Instructions

- Source of truth: `docs/PRD.md` (V1.1) for product rules, `docs/DESIGN_REFERENCE.png` for homepage visuals.
- Homepage must match the reference: top bar, hero, two glass cards, connect-email entry. No sidebar, KPI cards, charts or extra entries.
- Bulk sending uses fixed copy and must NEVER import or call DeepSeek (enforced by tests).
- AI generates drafts only; a human confirms before any send.
- No public registration. Admins invite users. All authorization is server-side; never trust client `user_id`/`role`.
- Secrets are server-only. Never put API keys in `NEXT_PUBLIC_*`, logs, issues or commits. OAuth/SMTP credentials are AES-256-GCM encrypted.
- ACCEPTED means the provider accepted the request, not delivered. UNKNOWN must not be auto-resent.
- Do not send mail to real candidates or run destructive production migrations without product-owner approval.
- Verify with `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and record results in `docs/PROGRESS.md`.
