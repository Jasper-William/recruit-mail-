-- Recruit Mail migration 0002: queue lease/recovery + history completeness.
-- Non-destructive. Run on a non-production Supabase project first.
--
-- Why expired leases become UNKNOWN (not QUEUED): a worker that dies after
-- the provider accepted the mail but before recording the result leaves an
-- ambiguous outcome. Requeueing could send a duplicate, so the recipient is
-- marked UNKNOWN for manual review and is never auto-resent (PRD §7/§8).

alter table public.email_recipients
  add column if not exists lease_expires_at timestamptz,
  add column if not exists locked_by text,
  add column if not exists next_attempt_at timestamptz,
  add column if not exists last_attempt_at timestamptz;

-- One history row per bulk recipient (NULL recipient_id rows are single sends).
create unique index if not exists email_messages_recipient_unique
  on public.email_messages (recipient_id);

create index if not exists email_recipients_due_idx
  on public.email_recipients (status, next_attempt_at)
  where status = 'QUEUED';
create index if not exists email_recipients_lease_idx
  on public.email_recipients (lease_expires_at)
  where status = 'PROCESSING';

-- Replace the 0001 claim function with a lease-aware version.
drop function if exists public.claim_email_recipients(integer);

create or replace function public.claim_email_recipients(
  batch_size integer,
  worker_id text,
  lease_seconds integer default 300
)
returns setof public.email_recipients
language plpgsql
security definer
set search_path = public
as $$
declare
  recovered record;
begin
  -- Recover expired leases as UNKNOWN + history rows (never auto-resend).
  for recovered in
    update public.email_recipients r
    set status = 'UNKNOWN',
        last_error_code = 'WORKER_LEASE_EXPIRED',
        last_error_message = '发送任务中断，结果不确定，请人工核实后再决定是否重发',
        lease_expires_at = null,
        locked_by = null,
        updated_at = now()
    where r.status = 'PROCESSING'
      and r.lease_expires_at is not null
      and r.lease_expires_at < now()
    returning r.*
  loop
    insert into public.email_messages (
      user_id, email_account_id, campaign_id, recipient_id, recipient_email,
      subject, sending_type, status, error_code, error_message
    )
    select c.user_id, c.sender_account_id, c.id, recovered.id,
           recovered.recipient_email, c.subject, 'BULK', 'UNKNOWN',
           'WORKER_LEASE_EXPIRED', recovered.last_error_message
    from public.email_campaigns c
    where c.id = recovered.campaign_id
    on conflict (recipient_id) do update
      set status = 'UNKNOWN',
          error_code = excluded.error_code,
          error_message = excluded.error_message;
  end loop;

  -- Atomically claim due QUEUED rows with a lease.
  return query
  update public.email_recipients r
  set status = 'PROCESSING',
      locked_by = worker_id,
      lease_expires_at = now() + make_interval(secs => greatest(30, least(lease_seconds, 900))),
      last_attempt_at = now(),
      updated_at = now()
  where r.id in (
    select id from public.email_recipients
    where status = 'QUEUED'
      and (next_attempt_at is null or next_attempt_at <= now())
    order by created_at
    limit greatest(1, least(batch_size, 100))
    for update skip locked
  )
  returning r.*;
end;
$$;

revoke all on function public.claim_email_recipients(integer, text, integer)
  from public, anon, authenticated;
