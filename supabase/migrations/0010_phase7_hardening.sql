-- V2.0.1 Phase 7 hardening. Additive/idempotent; apply after 0007-0009,
-- non-production first, production only with owner approval + backup.
--
-- candidate_cvs rows contain storage_path. Org members must not read it
-- via direct PostgREST access: CV metadata is served only by server APIs
-- (which strip storage_path), and downloads only via short-lived signed
-- URLs after CLEAN + expiry checks. Remove the authenticated select
-- grant/policy from 0008 (also fixed in 0008 for fresh installs).
revoke all on public.candidate_cvs from anon, authenticated;
drop policy if exists candidate_cvs_select_own_org on public.candidate_cvs;
grant all on public.candidate_cvs to service_role;
