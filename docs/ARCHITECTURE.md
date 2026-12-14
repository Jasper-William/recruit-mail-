# Architecture

## Stack decisions (Phase 0)
- Next.js App Router + TypeScript + Tailwind CSS 3 (stable, not canary).
- Supabase Auth (admin invite, no public registration) + PostgreSQL + RLS.
- DeepSeek server-only client (`lib/ai/deepseek.ts`), OpenAI-compatible `POST /chat/completions`, model from `DEEPSEEK_MODEL`.
- Outlook: Microsoft Graph delegated `Mail.Send`. Gmail: `gmail.send` scope. SMTP: Nodemailer with SSRF guard.
- Queue: PostgreSQL queue (`claim_email_recipients` with `FOR UPDATE SKIP LOCKED`, lease + `next_attempt_at` backoff, migration 0002) drained by a synchronous time-budgeted `drainQueue` on campaign start (25s) plus self-heal on status GET plus `/api/internal/process-queue` for Vercel Cron / external scheduler. Expired leases recover as UNKNOWN (never auto-resent). One `email_messages` history row per bulk recipient (unique `recipient_id`).
- Auth: server page guard (`requirePageUser`) on homepage and every business page; only ACTIVE profiles access pages/APIs; INVITED users activate via `/auth/set-password` + `POST /api/auth/activate`.
  - Inngest / Trigger.dev were considered: better retries/observability, but add a vendor account, signing keys and cost before V1 validation. Postgres queue needs no extra vendor and is idempotent; its limits (cron frequency by Vercel plan, batch throughput) are tracked in RISKS.md. Migrate if volume grows.
- Deployment: V1.1.0 merged to `main`; Production live at https://linktalent.work (Vercel, sin1) since 2026-12-13. Feature-branch pushes create Previews. Brand: Link-HR 邮件工作平台 with the 02 tech-flower logo served via `/api/logo` and `/api/logo-mark` (base64, binary push channel limitation).

## Boundaries
- `app/api` = HTTP boundary (auth, Zod, ownership). Business logic in `lib/`.
- Bulk modules must not import `lib/ai` (test-enforced).
- Service-role Supabase client is server-only and only used after session + ownership checks.
- Credentials encrypted with AES-256-GCM (`TOKEN_ENCRYPTION_KEY`), decrypted only in provider construction.
