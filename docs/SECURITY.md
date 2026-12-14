# Security

- No public registration; Supabase Auth invite flow; disabled accounts blocked in API layer.
- Server-side role/ownership checks on every API; RLS as second layer.
- OAuth: state verification, minimal scopes (Graph `Mail.Send`, Gmail `gmail.send`), refresh tokens AES-256-GCM encrypted, access tokens never sent to browser.
- SMTP: port allowlist, DNS resolution checked against private/loopback/metadata ranges, test-before-save, password never echoed or logged.
- Header-injection rejected in subject validation. User-composed mail is plain text; HTML is only used for the system invite template (escaped link) via multipart/alternative.
- Uploads: size limit, extension + magic-byte checks, in-memory parsing, no long-term storage.
- AI prompt treats JD/resume as untrusted data; anti-fabrication system rules; output schema-validated.
- Rate limiting on AI generation: DB-backed atomic claim (migration 0004, executed) with in-process memory fallback. Upload extraction rate-limited per user.
- Security headers on all routes: CSP (incl. configured Supabase origin), X-Frame-Options DENY, Referrer-Policy, Permissions-Policy; X-Powered-By disabled.
- Invite links land on a scanner-proof confirm page; the one-time token is verified only on explicit user click.
- Audit logs for user creation/disable/restore, mailbox connect/disconnect, admin history views. No secrets or resume text in logs.
- Suppression list checked before single and bulk sends.
