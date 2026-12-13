-- Explicit table privileges. Newer Supabase projects do not auto-grant
-- API roles on SQL-created tables; without these, PostgREST returns
-- 42501 permission denied even with correct RLS policies.
revoke all on all tables in schema public from anon;

grant select on public.profiles to authenticated;
grant select on public.email_accounts to authenticated;
grant select on public.email_campaigns to authenticated;
grant select on public.email_recipients to authenticated;
grant select on public.email_messages to authenticated;
-- email_credentials, suppression_entries, audit_logs: no client grants.

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
