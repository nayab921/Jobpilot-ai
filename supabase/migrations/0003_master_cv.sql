-- JobPilot AI, Phase 3: master CV per user, and a daily cap on AI requests.
-- Run after 0002_multi_user.sql (Dashboard -> SQL Editor -> paste -> Run).

-- ---------------------------------------------------------------------------
-- 1. The master CV: every true fact about the user, stored once as structured JSON.
--    The app validates its shape before saving; the size cap keeps rows small.
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists master_cv jsonb,
  add constraint master_cv_size check (master_cv is null or pg_column_size(master_cv) <= 60000);

-- ---------------------------------------------------------------------------
-- 2. AI usage: each user may make a limited number of AI requests per day, so one account
--    can't use up the shared free LLM quota.
-- ---------------------------------------------------------------------------
create table if not exists public.ai_usage (
  user_id  uuid not null references auth.users (id) on delete cascade,
  day      date not null default (now() at time zone 'utc')::date,
  count    int  not null default 0 check (count >= 0),
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;

create policy "own usage readable" on public.ai_usage for select to authenticated
  using (user_id = (select auth.uid()));
-- No insert/update policy: users can't edit their own counter. Only the function below can.

revoke all on public.ai_usage from anon, authenticated;
grant select on public.ai_usage to authenticated;
grant all on public.ai_usage to service_role;

-- Atomically counts one AI request for the caller. Returns false once today's limit is reached.
create or replace function public.use_ai_quota(daily_limit int default 30)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  used int;
begin
  if uid is null then
    return false;
  end if;
  insert into public.ai_usage (user_id, day, count)
  values (uid, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set count = public.ai_usage.count + 1
  returning count into used;
  -- Capped at 30 here, so calling this function directly with a bigger number gains nothing.
  return used <= least(greatest(daily_limit, 1), 30);
end;
$$;

revoke all on function public.use_ai_quota(int) from public, anon;
grant execute on function public.use_ai_quota(int) to authenticated;
