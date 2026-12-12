# Security

- No public registration; Supabase Auth invite flow; disabled accounts blocked in API layer.
- Server-side role/ownership checks on every API; RLS as second layer.
- OAuth: state verification, minimal scopes (Graph `Mail.Send`, Gmail `gmail.send`), refresh tokens AES-256-GCM encrypted, access tokens never sent to browser.
- SMTP: port allowlist, DNS resolution checked against private/loopback/metadata ranges, test-before-save, password never echoed or logged.
- Header-injection rejected in subject validation; plain-text bodies in V1 (no HTML sanitisation surface).
- Uploads: size limit, extension + magic-byte checks, in-memory parsing, no long-term storage.
- AI prompt treats JD/resume as untrusted data; anti-fabrication system rules; output schema-validated.
- Rate limiting on AI generation (in-process; see RISKS for multi-instance limits).
- Audit logs for user creation/disable/restore, mailbox connect/disconnect, admin history views. No secrets or resume text in logs.
- Suppression list checked before single and bulk sends.
