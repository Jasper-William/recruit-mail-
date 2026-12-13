-- Recruit Mail V1.0 initial schema
-- Run with Supabase CLI (`supabase db push`) or paste into the SQL editor of a
-- non-production project first. Never run destructive changes on production
-- without a backup and product-owner approval.

create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key,
  email text not null unique,
  role text not null default 'USER' check (role in ('ADMIN','USER')),
  status text not null default 'INVITED' check (status in ('INVITED','ACTIVE','DISABLED')),
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.email_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null check (provider in ('OUTLOOK','GMAIL','SMTP')),
  email_address text not null,
  display_name text,
  connection_status text not null default 'CONNECTED'
    check (connection_status in ('CONNECTED','REAUTH_REQUIRED','DISCONNECTED','ERROR')),
  is_default boolean not null default false,
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider, email_address)
);
-- At most one default sender per user.
create unique index email_accounts_one_default
  on public.email_accounts (user_id) where is_default;

create table public.email_credentials (
  id uuid primary key default gen_random_uuid(),
  email_account_id uuid not null unique references public.email_accounts(id) on delete cascade,
  credential_type text not null check (credential_type in ('OAUTH','SMTP')),
  encrypted_payload text not null,
  encryption_version text not null default 'v1',
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.email_campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  sender_account_id uuid not null references public.email_accounts(id),
  subject text not null,
  body text not null,
  status text not null default 'DRAFT'
    check (status in ('DRAFT','QUEUED','PROCESSING','COMPLETED','PARTIALLY_FAILED','FAILED','CANCEL_REQUESTED','CANCELLED')),
  total_recipients integer not null default 0,
  queued_count integer not null default 0,
  accepted_count integer not null default 0,
  failed_count integer not null default 0,
  cancelled_count integer not null default 0,
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  unique (user_id, idempotency_key)
);

create table public.email_recipients (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.email_campaigns(id) on delete cascade,
  recipient_email text not null,
  normalized_email text not null,
  status text not null default 'PENDING'
    check (status in ('PENDING','QUEUED','PROCESSING','ACCEPTED','FAILED','UNKNOWN','CANCELLED')),
  idempotency_key text not null unique,
  provider_message_id text,
  attempt_count integer not null default 0,
  last_error_code text,
  last_error_message text,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, normalized_email)
);

create table public.email_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  email_account_id uuid not null references public.email_accounts(id),
  campaign_id uuid references public.email_campaigns(id) on delete set null,
  recipient_id uuid references public.email_recipients(id) on delete set null,
  recipient_email text not null,
  subject text not null,
  -- Body snapshots are intentionally NOT stored (data minimisation, PRD §6.6).
  sending_type text not null check (sending_type in ('MANUAL','AI_ASSISTED','BULK')),
  status text not null
    check (status in ('QUEUED','PROCESSING','ACCEPTED','FAILED','CANCELLED','UNKNOWN')),
  provider_message_id text,
  error_code text,
  error_message text,
  idempotency_key text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (user_id, idempotency_key)
);

create table public.suppression_entries (
  id uuid primary key default gen_random_uuid(),
  email_normalized text not null unique,
  reason text,
  source text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.profiles(id),
  action text not null,
  target_type text not null,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index profiles_status_role_idx on public.profiles (status, role);
create index email_accounts_user_status_idx on public.email_accounts (user_id, connection_status);
create index email_campaigns_user_created_idx on public.email_campaigns (user_id, created_at desc);
create index email_recipients_campaign_status_idx on public.email_recipients (campaign_id, status);
create index email_recipients_queue_idx on public.email_recipients (status, created_at) where status = 'QUEUED';
create index email_messages_user_created_idx on public.email_messages (user_id, created_at desc);
create index email_messages_recipient_idx on public.email_messages (recipient_email);
create index audit_logs_actor_created_idx on public.audit_logs (actor_user_id, created_at desc);

-- Atomic queue claim (PostgreSQL queue). Called only by the service role.
create or replace function public.claim_email_recipients(batch_size integer)
returns setof public.email_recipients
language sql
security definer
set search_path = public
as $$
  update public.email_recipients r
  set status = 'PROCESSING', updated_at = now()
  where r.id in (
    select id from public.email_recipients
    where status = 'QUEUED'
    order by created_at
    limit greatest(1, least(batch_size, 100))
    for update skip locked
  )
  returning r.*;
$$;
revoke all on function public.claim_email_recipients(integer) from public, anon, authenticated;

-- Row Level Security -------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.email_accounts enable row level security;
alter table public.email_credentials enable row level security;
alter table public.email_campaigns enable row level security;
alter table public.email_recipients enable row level security;
alter table public.email_messages enable row level security;
alter table public.suppression_entries enable row level security;
alter table public.audit_logs enable row level security;

-- Users may read their own profile; role/status changes happen server-side only.
create policy profiles_select_own on public.profiles
  for select to authenticated using (auth.uid() = id);

create policy email_accounts_select_own on public.email_accounts
  for select to authenticated using (auth.uid() = user_id);

-- No client policy on email_credentials: only the service role can read them.

create policy campaigns_select_own on public.email_campaigns
  for select to authenticated using (auth.uid() = user_id);

create policy recipients_select_own on public.email_recipients
  for select to authenticated using (
    exists (select 1 from public.email_campaigns c
            where c.id = campaign_id and c.user_id = auth.uid())
  );

create policy messages_select_own on public.email_messages
  for select to authenticated using (auth.uid() = user_id);

-- No client policies on suppression_entries / audit_logs (service role only).
-- All writes go through server APIs that verify session, role and ownership.
