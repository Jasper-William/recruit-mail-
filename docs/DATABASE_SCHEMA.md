# Database Schema

Migration: `supabase/migrations/0001_init.sql` (profiles, email_accounts, email_credentials, email_campaigns, email_recipients, email_messages, suppression_entries, audit_logs).

Key constraints:
- One default sender per user (partial unique index).
- Campaign recipient unique per campaign; recipient idempotency key unique.
- Campaign/message idempotency unique per user.
- Email body snapshots are NOT stored (data minimisation).
- RLS enabled on all business tables; `email_credentials`, `suppression_entries`, `audit_logs` have no client policies (service role only).
- Queue claim function is `security definer`, revoked from anon/authenticated.
