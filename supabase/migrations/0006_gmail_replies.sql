-- JobPilot AI: company replies from Gmail.
-- Run after 0005_mock_interviews.sql (Dashboard -> SQL Editor -> paste -> Run).

-- ---------------------------------------------------------------------------
-- 1. One Gmail connection per user. The refresh token is encrypted by the app (AES-GCM with
--    GMAIL_TOKEN_KEY, which only the server has), so the database never holds it in plain text.
-- ---------------------------------------------------------------------------
create table if not exists public.gmail_connections (
  user_id        uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  email          text not null check (char_length(email) <= 254),
  refresh_token  text not null check (char_length(refresh_token) <= 2000),
  last_sync_at   timestamptz,
  created_at     timestamptz not null default now()
);

alter table public.gmail_connections enable row level security;
create policy "own gmail connection" on public.gmail_connections for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.gmail_connections from anon;
grant select, insert, update, delete on public.gmail_connections to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Replies found in Gmail, linked to a tracked job. Only the sender, subject and a short snippet are kept.
-- ---------------------------------------------------------------------------
create table if not exists public.job_replies (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  gmail_id     text not null check (char_length(gmail_id) <= 64),
  thread_id    text not null check (char_length(thread_id) <= 64),
  job_id       uuid not null references public.jobs (id) on delete cascade,
  sender       text not null check (char_length(sender) <= 300),
  subject      text not null check (char_length(subject) <= 300),
  snippet      text not null check (char_length(snippet) <= 500),
  kind         text not null check (kind in ('interview', 'rejection', 'offer', 'reply')),
  received_at  timestamptz not null,
  primary key (user_id, gmail_id)
);

create index if not exists job_replies_job_idx on public.job_replies (user_id, job_id, received_at desc);

alter table public.job_replies enable row level security;
create policy "own replies" on public.job_replies for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.job_replies from anon;
grant select, insert, update, delete on public.job_replies to authenticated;
