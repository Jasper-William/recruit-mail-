# Deployment

## Preview first
1. Push `feature/full-stack-v1` to GitHub `recruit-mail` (private).
2. Import the repo into Vercel (framework: Next.js). Do not connect Production domain yet.
3. Set Preview environment variables from `.env.example` (separate Supabase project from Production).
4. Run `supabase/migrations/0001_init.sql` on the Preview database.
5. Register OAuth redirect URIs for the Preview URL (Microsoft/Google consoles).
6. Deploy Preview; verify build, login protection, `/api/health`, homepage on desktop/mobile.
7. Only send test mail to owner-approved test mailboxes.

## Queue draining
`/api/internal/process-queue` requires `Authorization: Bearer $CRON_SECRET`.
On Vercel Pro, add a cron entry in `vercel.json`:
`{"crons":[{"path":"/api/internal/process-queue","schedule":"* * * * *"}]}`
On Hobby, use an external scheduler with the same header, or rely on `after()` batches for small campaigns.

## Production gate
Owner approval required for: production domain switch, production DB migration, real-candidate sending, paid plan upgrades. Output the PRD §19.4 checklist before requesting approval.
