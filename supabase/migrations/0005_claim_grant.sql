-- Recruit Mail migration 0005: grant queue claim RPC to service_role.
-- Migration 0002 revoked execute from public/anon/authenticated but never
-- granted it to service_role, so the server worker could not claim queued
-- recipients (real bulk test 2026-12-13: rows stuck QUEUED, attempt_count 0).
grant execute on function public.claim_email_recipients(integer, text, integer)
  to service_role;
