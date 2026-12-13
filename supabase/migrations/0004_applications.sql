-- JobPilot AI, Phase 4: application packs, the tracker and its history.
-- Run after 0003_master_cv.sql (Dashboard -> SQL Editor -> paste -> Run).

-- ---------------------------------------------------------------------------
-- 1. More detail on each tracked job (one row per user and job, already protected by RLS).
-- ---------------------------------------------------------------------------
alter table public.job_status
  add column if not exists applied_at    timestamptz,
  add column if not exists interview_at  timestamptz,
  add column if not exists follow_up_on  date,
  add column if not exists cover_letter  text,
  add column if not exists answers       jsonb not null default '{}'::jsonb;

alter table public.job_status
  add constraint cover_letter_len check (cover_letter is null or char_length(cover_letter) <= 4000),
  add constraint answers_size check (pg_column_size(answers) <= 20000),
  add constraint answers_is_object check (jsonb_typeof(answers) = 'object');

create index if not exists job_status_follow_up_idx on public.job_status (user_id, follow_up_on)
  where follow_up_on is not null;

-- ---------------------------------------------------------------------------
-- 2. History: one row each time an application changes stage (for the timeline and weekly summary).
--    Rows are written by a trigger, so they always match what really happened.
-- ---------------------------------------------------------------------------
create table if not exists public.application_events (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  job_id      uuid not null references public.jobs (id) on delete cascade,
  from_status text,
  to_status   text not null,
  at          timestamptz not null default now()
);

create index if not exists application_events_user_idx on public.application_events (user_id, at desc);

alter table public.application_events enable row level security;

create policy "own events readable" on public.application_events for select to authenticated
  using (user_id = (select auth.uid()));
-- No insert/update/delete policies: only the trigger below writes history.

revoke all on public.application_events from anon, authenticated;
grant select on public.application_events to authenticated;
grant all on public.application_events to service_role;

create or replace function public.log_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.application_events (user_id, job_id, from_status, to_status)
    values (new.user_id, new.job_id, case when tg_op = 'UPDATE' then old.status end, new.status);
  end if;
  return new;
end;
$$;

drop trigger if exists job_status_history on public.job_status;
create trigger job_status_history
  after insert or update of status on public.job_status
  for each row execute function public.log_status_change();

-- ---------------------------------------------------------------------------
-- 3. Old jobs are deleted after 60 days, EXCEPT jobs someone has saved or applied to, so the tracker
--    never loses them. The worker calls this instead of deleting rows itself.
-- ---------------------------------------------------------------------------
create or replace function public.prune_old_jobs(older_than timestamptz)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  removed integer;
begin
  delete from public.jobs j
  where j.posted_at < older_than
    and not exists (
      select 1 from public.job_status s where s.job_id = j.id and s.status <> 'hidden'
    );
  get diagnostics removed = row_count;
  return removed;
end;
$$;

revoke all on function public.prune_old_jobs(timestamptz) from public, anon, authenticated;
grant execute on function public.prune_old_jobs(timestamptz) to service_role;
