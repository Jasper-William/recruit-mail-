# Database Schema

Migrations 0001-0005, all executed on the Supabase project (2026-12-12/13): `0001_init.sql` (profiles, email_accounts, email_credentials, email_campaigns, email_recipients, email_messages, suppression_entries, audit_logs + RLS), `0002_queue_lease_history.sql` (queue lease/backoff, expired-lease recovery to UNKNOWN, one history row per recipient incl. FAILED/UNKNOWN/CANCELLED), `0003_table_grants.sql` (API-role table grants; newer Supabase projects do not auto-grant), `0004_ai_rate_limit.sql` (`ai_generation_events` + atomic `claim_ai_generation` RPC), `0005_claim_grant.sql` (grant execute on `claim_email_recipients` to service_role; root-cause fix for the bulk-queue P0).

Key constraints:
- One default sender per user (partial unique index).
- Campaign recipient unique per campaign; recipient idempotency key unique.
- Campaign/message idempotency unique per user.
- Email body snapshots are NOT stored (data minimisation).
- RLS enabled on all business tables; `email_credentials`, `suppression_entries`, `audit_logs` have no client policies (service role only).
- Queue claim function is `security definer`, revoked from anon/authenticated, granted to service_role (0005). Same pattern for `claim_ai_generation` (0004).
- `ai_generation_events` RLS-enabled with no client policies/grants (service role only).
