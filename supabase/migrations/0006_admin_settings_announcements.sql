-- 0006: admin app settings (send limits) + system announcements.
-- Both tables are service-role only: RLS enabled with no client policies,
-- no grants to anon/authenticated. All access goes through server APIs
-- after admin authorization. Until this migration is applied in
-- production, application code falls back to env defaults / no
-- announcements and must not error.

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists announcements_active_created_idx
  on public.announcements (is_active, created_at desc);

alter table public.app_settings enable row level security;
alter table public.announcements enable row level security;

revoke all on public.app_settings from anon, authenticated;
revoke all on public.announcements from anon, authenticated;
grant all on public.app_settings to service_role;
grant all on public.announcements to service_role;
