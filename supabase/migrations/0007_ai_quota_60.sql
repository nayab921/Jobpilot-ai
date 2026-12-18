-- JobPilot AI: raise the per-user daily AI cap from 30 to 60 requests.
-- Autopilot spends 2 per job, so 30 ran out before project ideas and mock interviews.
-- Run after 0006 (Dashboard -> SQL Editor -> paste -> Run). Safe to run more than once.
create or replace function public.use_ai_quota(daily_limit int default 60)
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
  -- Capped here too, so calling this function directly with a bigger number gains nothing.
  return used <= least(greatest(daily_limit, 1), 60);
end;
$$;

revoke all on function public.use_ai_quota(int) from public, anon;
grant execute on function public.use_ai_quota(int) to authenticated;
