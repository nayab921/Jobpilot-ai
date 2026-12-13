-- JobPilot AI: initial schema (Phase 1)
-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.

-- ---------------------------------------------------------------------------
-- Access control: only e-mails in this table can read or change anything.
-- ---------------------------------------------------------------------------
create table if not exists public.allowed_users (
  email text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);

create or replace function public.is_allowed()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.allowed_users
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.is_allowed() from public;
grant execute on function public.is_allowed() to authenticated;

-- ---------------------------------------------------------------------------
-- Jobs collected by the worker (written only with the service-role key).
-- ---------------------------------------------------------------------------
create table if not exists public.jobs (
  id               uuid primary key default gen_random_uuid(),
  source           text not null,
  source_id        text not null,
  dedupe_key       text not null,
  title            text not null,
  company          text not null,
  company_logo     text,
  url              text not null,
  apply_url        text,
  location_text    text,
  eligibility      text not null check (eligibility in ('worldwide','pakistan','asia','maybe','pakistan_only')),
  fields           text[] not null default '{}',
  skills           text[] not null default '{}',
  seniority        text not null default 'unspecified'
                     check (seniority in ('intern','entry','junior','mid','senior','lead','unspecified')),
  employment_type  text,
  salary_min       numeric,
  salary_max       numeric,
  salary_currency  text,
  salary_period    text,
  description      text,
  posted_at        timestamptz not null,
  expires_at       timestamptz,
  first_seen_at    timestamptz not null default now(),
  last_seen_at     timestamptz not null default now(),
  is_active        boolean not null default true,
  unique (source, source_id)
);

create index if not exists jobs_posted_at_idx   on public.jobs (posted_at desc);
create index if not exists jobs_dedupe_key_idx  on public.jobs (dedupe_key);
create index if not exists jobs_fields_idx      on public.jobs using gin (fields);
create index if not exists jobs_skills_idx      on public.jobs using gin (skills);
create index if not exists jobs_active_idx      on public.jobs (is_active, posted_at desc);

-- ---------------------------------------------------------------------------
-- What the user did with each job (saved / hidden; the tracker grows in Phase 4).
-- ---------------------------------------------------------------------------
create table if not exists public.job_status (
  job_id      uuid primary key references public.jobs (id) on delete cascade,
  status      text not null check (status in ('saved','hidden','applied','interview','offer','rejected')),
  note        text check (char_length(note) <= 2000),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Search preferences (one row per user).
-- ---------------------------------------------------------------------------
create table if not exists public.preferences (
  email          text primary key references public.allowed_users (email) on delete cascade,
  fields         text[] not null default '{frontend,fullstack,ai_ml}',
  seniority      text[] not null default '{intern,entry,junior,mid,unspecified}',
  eligibility    text[] not null default '{worldwide,pakistan,asia,maybe}',
  max_age_days   int    not null default 14 check (max_age_days between 1 and 60),
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- One row per worker run, so the dashboard can show when data was refreshed.
-- ---------------------------------------------------------------------------
create table if not exists public.ingest_runs (
  id            bigint generated always as identity primary key,
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  source_counts jsonb not null default '{}',
  kept          int not null default 0,
  errors        jsonb not null default '[]'
);

-- ---------------------------------------------------------------------------
-- Row Level Security: nothing is readable without being on the allow-list.
-- The worker uses the service-role key, which bypasses RLS by design.
-- ---------------------------------------------------------------------------
alter table public.allowed_users enable row level security;
alter table public.jobs          enable row level security;
alter table public.job_status    enable row level security;
alter table public.preferences   enable row level security;
alter table public.ingest_runs   enable row level security;

create policy "allowed users read jobs"
  on public.jobs for select to authenticated using (public.is_allowed());

create policy "allowed users read runs"
  on public.ingest_runs for select to authenticated using (public.is_allowed());

create policy "allowed users manage status"
  on public.job_status for all to authenticated
  using (public.is_allowed()) with check (public.is_allowed());

create policy "users manage own preferences"
  on public.preferences for all to authenticated
  using (public.is_allowed() and email = lower(auth.jwt() ->> 'email'))
  with check (public.is_allowed() and email = lower(auth.jwt() ->> 'email'));

create policy "users see own allow-list row"
  on public.allowed_users for select to authenticated
  using (email = lower(auth.jwt() ->> 'email'));

-- ---------------------------------------------------------------------------
-- Explicit grants (newer Supabase projects don't expose new tables to the API automatically).
-- Anonymous visitors get nothing; signed-in users still pass through the RLS policies above.
-- ---------------------------------------------------------------------------
revoke all on public.jobs, public.job_status, public.preferences, public.ingest_runs, public.allowed_users from anon;
grant select on public.jobs, public.ingest_runs, public.allowed_users to authenticated;
grant select, insert, update, delete on public.job_status, public.preferences to authenticated;
grant all on public.jobs, public.job_status, public.preferences, public.ingest_runs, public.allowed_users to service_role;
grant usage, select on all sequences in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Add yourself (replace with your login e-mail, lower case):
-- insert into public.allowed_users (email) values ('you@example.com');
-- ---------------------------------------------------------------------------
