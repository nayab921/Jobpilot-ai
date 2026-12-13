-- JobPilot AI: open sign-up for everyone, with every user's data kept private.
-- Run after 0001_init.sql (Dashboard -> SQL Editor -> paste -> Run).
--
-- Before: one allow-list of e-mails could use the app.
-- After:  anyone can sign up (with a confirmed e-mail). Jobs are shared and read-only;
--         saved/hidden jobs, preferences and profiles belong to one user each (auth.uid()).

-- ---------------------------------------------------------------------------
-- 1. Remove the allow-list.
-- ---------------------------------------------------------------------------
drop policy if exists "allowed users read jobs" on public.jobs;
drop policy if exists "allowed users read runs" on public.ingest_runs;
drop policy if exists "allowed users manage status" on public.job_status;
drop policy if exists "users manage own preferences" on public.preferences;
drop policy if exists "users see own allow-list row" on public.allowed_users;
drop table if exists public.preferences;
drop table if exists public.job_status;
drop table if exists public.allowed_users;
drop function if exists public.is_allowed();

-- ---------------------------------------------------------------------------
-- 2. Shared, read-only data: any signed-in user can read jobs and run history.
-- ---------------------------------------------------------------------------
create policy "signed-in users read jobs"
  on public.jobs for select to authenticated using (true);

create policy "signed-in users read runs"
  on public.ingest_runs for select to authenticated using (true);

-- ---------------------------------------------------------------------------
-- 3. Per-user data. user_id defaults to the caller, and RLS pins every row to its owner.
-- ---------------------------------------------------------------------------
create table public.job_status (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  job_id      uuid not null references public.jobs (id) on delete cascade,
  status      text not null check (status in ('saved','hidden','applied','interview','offer','rejected')),
  note        text check (char_length(note) <= 2000),
  updated_at  timestamptz not null default now(),
  primary key (user_id, job_id)
);

create table public.profiles (
  user_id      uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  full_name    text check (char_length(full_name) <= 120),
  headline     text check (char_length(headline) <= 200),
  skills       text[] not null default '{}' check (cardinality(skills) <= 60),
  fields       text[] not null default '{}' check (cardinality(fields) <= 11),
  levels       text[] not null default '{intern,entry,junior,mid,unspecified}',
  cv_text      text check (char_length(cv_text) <= 20000),
  updated_at   timestamptz not null default now()
);

alter table public.job_status enable row level security;
alter table public.profiles   enable row level security;

create policy "own statuses" on public.job_status for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "own profile" on public.profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create index job_status_user_idx on public.job_status (user_id, status);

-- ---------------------------------------------------------------------------
-- 4. Grants (anonymous visitors get nothing; RLS still applies to signed-in users).
-- ---------------------------------------------------------------------------
revoke all on public.job_status, public.profiles from anon;
grant select, insert, update, delete on public.job_status, public.profiles to authenticated;
grant all on public.job_status, public.profiles to service_role;
