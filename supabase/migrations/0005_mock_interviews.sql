-- JobPilot AI, Phase 5: mock interview practice history.
-- Run after 0004_applications.sql (Dashboard -> SQL Editor -> paste -> Run).

-- One row per practice session: the questions asked, the user's answers and the feedback.
-- The role and company are copied in, so history survives when an old job is cleaned up.
create table if not exists public.mock_interviews (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  job_id      uuid references public.jobs (id) on delete set null,
  role_title  text not null check (char_length(role_title) between 1 and 200),
  company     text check (company is null or char_length(company) <= 200),
  items       jsonb not null default '[]'::jsonb,
  overall     int check (overall between 0 and 100),
  review      text check (review is null or char_length(review) <= 4000),
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  constraint items_is_array check (jsonb_typeof(items) = 'array'),
  constraint items_size check (pg_column_size(items) <= 80000)
);

create index if not exists mock_interviews_user_idx on public.mock_interviews (user_id, started_at desc);

alter table public.mock_interviews enable row level security;

create policy "own mocks readable" on public.mock_interviews for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own mocks insertable" on public.mock_interviews for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "own mocks updatable" on public.mock_interviews for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own mocks deletable" on public.mock_interviews for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.mock_interviews from anon, authenticated;
grant select, insert, update, delete on public.mock_interviews to authenticated;
grant all on public.mock_interviews to service_role;

-- Keeps storage bounded now that sign-up is open: at most 200 practice sessions per user.
create or replace function public.limit_mock_interviews()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.mock_interviews where user_id = new.user_id) >= 200 then
    raise exception 'Practice history is full: delete some old sessions first.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists mock_interviews_limit on public.mock_interviews;
create trigger mock_interviews_limit
  before insert on public.mock_interviews
  for each row execute function public.limit_mock_interviews();
