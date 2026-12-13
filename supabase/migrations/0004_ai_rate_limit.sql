-- AI generation rate limiting: DB-backed per-user counter.
-- Non-destructive. Until this migration is run, the application safely
-- falls back to the in-process limiter (see lib/rate-limit/ai.ts).

create table if not exists public.ai_generation_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists ai_generation_events_user_created_idx
  on public.ai_generation_events (user_id, created_at desc);

-- Service-role only: no client policies, no client grants.
alter table public.ai_generation_events enable row level security;
revoke all on public.ai_generation_events from anon;
revoke all on public.ai_generation_events from authenticated;
grant all on public.ai_generation_events to service_role;

-- Atomically claim one AI generation slot for a user within the last hour.
-- Returns true when the slot was claimed (event recorded), false when the
-- hourly limit has been reached. Advisory lock serialises per-user claims
-- so concurrent requests cannot both slip past the limit.
create or replace function public.claim_ai_generation(p_user_id uuid, p_limit integer)
returns boolean
language plpgsql
as $$
declare
  recent_count integer;
begin
  perform pg_advisory_xact_lock(hashtext('ai_generation:' || p_user_id::text));
  select count(*) into recent_count
  from public.ai_generation_events
  where user_id = p_user_id
    and created_at >= now() - interval '1 hour';
  if recent_count >= greatest(p_limit, 1) then
    return false;
  end if;
  insert into public.ai_generation_events (user_id) values (p_user_id);
  return true;
end;
$$;

revoke all on function public.claim_ai_generation(uuid, integer) from public;
revoke all on function public.claim_ai_generation(uuid, integer) from anon;
revoke all on function public.claim_ai_generation(uuid, integer) from authenticated;
grant execute on function public.claim_ai_generation(uuid, integer) to service_role;
