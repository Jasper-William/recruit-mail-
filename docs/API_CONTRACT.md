# API Contract

All APIs return `{ success, data, requestId }` or `{ success:false, error:{code,message}, requestId }`. All require a verified session except `/api/health` and the cron-secret-protected internal endpoint.

- `POST /api/ai/generate-email` — draft only, never sends. Body: mode, jdText, resumeText, candidateName/Email, jobTitle, language, tone, purpose, additionalInstructions.
- `POST /api/emails/send` — one email. Body: emailAccountId, recipientEmail, subject, body, source, idempotencyKey.
- `POST /api/campaigns` — create draft campaign (dedupe/validate/suppression). `GET /api/campaigns/:id`, `POST /api/campaigns/:id/start` (idempotent), `POST /api/campaigns/:id/cancel` (unsent only).
- `GET/POST /api/email-accounts` — list own accounts / connect SMTP. `POST /api/email-accounts/:id` — `{action:"default"|"disconnect"}`.
- `GET /api/email-accounts/oauth/microsoft|google` + `/callback` — OAuth start/callback with state verification.
- `GET /api/history?page&pageSize&status&sendingType&recipientSearch&dateFrom&dateTo` — own records; admins see all (audited).
- `GET/POST/PATCH /api/admin/users` — admin only; invite, disable, restore.
- `POST /api/files/extract` — TXT/PDF/DOCX text extraction in memory (5MB limit, magic-byte checks), file not stored.
- `GET|POST /api/internal/process-queue` — `Authorization: Bearer $CRON_SECRET`.
