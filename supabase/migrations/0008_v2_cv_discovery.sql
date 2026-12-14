-- V2.0.1 Phase 2: CV Discovery (talent search history/results with source
-- gate, candidate CV files with scan state machine + 30-day retention).
-- Additive only. DO NOT apply to production without owner approval and a
-- backup. Requires migration 0007 (organizations/candidates) first.
-- Owner decisions: Exa PoC, companies fully independent, independent
-- ClamAV worker, original CV = PDF/DOCX only, delete after 30 days,
-- unscanned files are never downloadable.

create table if not exists public.talent_searches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  created_by uuid references public.profiles(id),
  mode text not null check (mode in ('JD','KEYWORD')),
  -- Query text is the consultant's own JD/keywords, kept for history only.
  query_text text not null default '',
  candidate_name text,
  keywords text,
  provider text not null default 'EXA',
  result_count integer not null default 0 check (result_count >= 0),
  created_at timestamptz not null default now()
);
create index if not exists talent_searches_org_created_idx
  on public.talent_searches (organization_id, created_at desc);

create table if not exists public.talent_search_results (
  id uuid primary key default gen_random_uuid(),
  search_id uuid not null references public.talent_searches(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null default '',
  url text not null,
  snippet text not null default '',
  domain text not null default '',
  file_type text not null default 'UNKNOWN'
    check (file_type in ('PDF','DOCX','WEB','UNKNOWN')),
  -- Source gate: ALLOWED = public PDF/DOCX direct link;
  -- REVIEW = web page / unknown type, needs manual confirmation;
  -- BLOCKED = login wall / private network / non-https / IP literal.
  gate_status text not null default 'REVIEW'
    check (gate_status in ('ALLOWED','REVIEW','BLOCKED')),
  gate_reason text not null default '',
  published_date timestamptz,
  candidate_id uuid references public.candidates(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists talent_search_results_search_idx
  on public.talent_search_results (search_id, created_at);
create index if not exists talent_search_results_org_idx
  on public.talent_search_results (organization_id, created_at desc);
create index if not exists talent_search_results_candidate_idx
  on public.talent_search_results (candidate_id) where candidate_id is not null;

create table if not exists public.candidate_cvs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  candidate_id uuid not null references public.candidates(id) on delete cascade,
  search_result_id uuid references public.talent_search_results(id) on delete set null,
  source_url text not null,
  -- Null until the file is actually stored in the private bucket.
  storage_path text,
  filename text not null,
  content_type text not null,
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  -- Scan state machine (see lib/v2/cv.ts). Only CLEAN + unexpired +
  -- storage_path present may be downloaded. INFECTED/ERROR/QUARANTINED
  -- are quarantined; NOT_CONFIGURED means ClamAV/Storage is not set up
  -- yet and the file must never be treated as scanned.
  scan_status text not null default 'PENDING'
    check (scan_status in ('PENDING','SCANNING','CLEAN','INFECTED','ERROR',
                           'NOT_CONFIGURED','QUARANTINED','EXPIRED','DELETED')),
  scan_detail text not null default '',
  scanned_at timestamptz,
  -- Owner decision: original CV files are deleted after 30 days.
  expires_at timestamptz not null default (now() + interval '30 days'),
  deleted_at timestamptz,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists candidate_cvs_org_candidate_idx
  on public.candidate_cvs (organization_id, candidate_id, created_at desc);
create index if not exists candidate_cvs_expiry_idx
  on public.candidate_cvs (expires_at)
  where scan_status <> 'DELETED';
create index if not exists candidate_cvs_source_idx
  on public.candidate_cvs (candidate_id, source_url);

-- Private Storage bucket for original CV files. public=false: objects are
-- only reachable through short-lived signed URLs issued by server APIs
-- after organization + scan-status checks. No storage.objects policies
-- are created for anon/authenticated, so direct client access is denied
-- by default; only the service role (server) can read/write.
-- Wrapped so the migration still succeeds where the storage schema is
-- unavailable (bucket then must be created manually, see
-- docs/V2_0_1_PHASE2.md); the app reports NOT_CONFIGURED until it exists.
do $$
begin
  insert into storage.buckets (id, name, public)
  values ('candidate-cvs', 'candidate-cvs', false)
  on conflict (id) do update set public = false;
exception when others then
  raise notice 'candidate-cvs bucket not created automatically: %', sqlerrm;
end $$;

alter table public.talent_searches enable row level security;
alter table public.talent_search_results enable row level security;
alter table public.candidate_cvs enable row level security;

revoke all on public.talent_searches from anon, authenticated;
revoke all on public.talent_search_results from anon, authenticated;
revoke all on public.candidate_cvs from anon, authenticated;
grant all on public.talent_searches to service_role;
grant all on public.talent_search_results to service_role;
grant all on public.candidate_cvs to service_role;

-- Defense in depth: authenticated clients may only read rows of an
-- organization they actively belong to. Writes go through server APIs
-- (service role) after authorization; no client write policies.
grant select on public.talent_searches to authenticated;
grant select on public.talent_search_results to authenticated;
grant select on public.candidate_cvs to authenticated;

drop policy if exists talent_searches_select_own_org on public.talent_searches;
create policy talent_searches_select_own_org on public.talent_searches
  for select to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = talent_searches.organization_id
      and m.user_id = auth.uid() and m.status = 'ACTIVE'
  ));

drop policy if exists talent_search_results_select_own_org on public.talent_search_results;
create policy talent_search_results_select_own_org on public.talent_search_results
  for select to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = talent_search_results.organization_id
      and m.user_id = auth.uid() and m.status = 'ACTIVE'
  ));

drop policy if exists candidate_cvs_select_own_org on public.candidate_cvs;
create policy candidate_cvs_select_own_org on public.candidate_cvs
  for select to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.organization_id = candidate_cvs.organization_id
      and m.user_id = auth.uid() and m.status = 'ACTIVE'
  ));
