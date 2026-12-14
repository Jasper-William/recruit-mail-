-- V2.0.1 Phase 1: organizations, username accounts, candidates.
-- Additive only. DO NOT apply to production without owner approval, backup,
-- and the separate old-account retirement plan. Existing V1 rows are kept;
-- the Link organization is seeded and existing profiles are NOT migrated
-- (owner decision: old accounts are retired at production cutover, not here).

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  name text not null,
  status text not null default 'ACTIVE' check (status in ('ACTIVE','DISABLED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'MEMBER' check (role in ('OWNER','ADMIN','MEMBER')),
  status text not null default 'ACTIVE' check (status in ('ACTIVE','DISABLED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index if not exists organization_members_user_idx
  on public.organization_members (user_id, status);

alter table public.profiles
  add column if not exists username text,
  add column if not exists must_change_password boolean not null default false,
  add column if not exists organization_id uuid references public.organizations(id);
-- Username is globally unique (owner decision), case-insensitive.
create unique index if not exists profiles_username_unique
  on public.profiles (lower(username)) where username is not null;
alter table public.profiles
  drop constraint if exists profiles_username_format;
alter table public.profiles
  add constraint profiles_username_format
  check (username is null or username ~ '^[a-z][a-z0-9_.-]{2,31}$');

create table if not exists public.candidates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  full_name text not null,
  email text,
  phone text,
  current_title text,
  current_company text,
  location text,
  summary text,
  source text not null default 'MANUAL'
    check (source in ('MANUAL','AI_SEARCH','EMAIL_CONTACT_IMPORT')),
  status text not null default 'NEW'
    check (status in ('NEW','CONTACTED','IN_PROCESS','ARCHIVED')),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists candidates_org_created_idx
  on public.candidates (organization_id, created_at desc);
create unique index if not exists candidates_org_email_unique
  on public.candidates (organization_id, lower(email)) where email is not null;

insert into public.organizations (slug, name)
values ('link', '邻客咨询')
on conflict (slug) do nothing;

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.candidates enable row level security;

revoke all on public.organizations from anon, authenticated;
revoke all on public.organization_members from anon, authenticated;
revoke all on public.candidates from anon, authenticated;
grant all on public.organizations to service_role;
grant all on public.organization_members to service_role;
grant all on public.candidates to service_role;

-- Defense in depth: authenticated clients may only read rows of an
-- organization they actively belong to. Writes go through server APIs
-- (service role) after authorization; no client write policies.
grant select on public.organizations to authenticated;
grant select on public.organization_members to authenticated;
grant select on public.candidates to authenticated;

drop policy if exists organizations_select_member on public.organizations;
create policy organizations_select_member on public.organizations
  for select to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = organizations.id
      and m.user_id = auth.uid() and m.status = 'ACTIVE'
  ));

drop policy if exists organization_members_select_own_org on public.organization_members;
create policy organization_members_select_own_org on public.organization_members
  for select to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = organization_members.organization_id
      and m.user_id = auth.uid() and m.status = 'ACTIVE'
  ));

drop policy if exists candidates_select_own_org on public.candidates;
create policy candidates_select_own_org on public.candidates
  for select to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = candidates.organization_id
      and m.user_id = auth.uid() and m.status = 'ACTIVE'
  ));
