-- "Report a bug": anyone signed in can file one; only admins can read them.
--
-- Read them in Supabase → Table Editor → bug_reports, newest first. The page
-- and browser are captured automatically so a report like "it broke" is still
-- something you can act on. Safe to re-run.

create table if not exists public.bug_reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id text references public.users (id) on delete set null,
  page        text not null check (char_length(page) <= 200),
  message     text not null check (char_length(trim(message)) between 5 and 2000),
  user_agent  text check (char_length(user_agent) <= 400),
  created_at  timestamptz not null default now()
);

create index if not exists bug_reports_created_idx on public.bug_reports (created_at desc);

alter table public.bug_reports enable row level security;
grant select, insert, delete on public.bug_reports to authenticated;

drop policy if exists "anyone signed in files a bug report" on public.bug_reports;
create policy "anyone signed in files a bug report" on public.bug_reports
  for insert to authenticated
  with check (reporter_id = public.current_app_user_id());

drop policy if exists "admins read bug reports" on public.bug_reports;
create policy "admins read bug reports" on public.bug_reports
  for select to authenticated
  using (public.is_admin());

drop policy if exists "admins clear bug reports" on public.bug_reports;
create policy "admins clear bug reports" on public.bug_reports
  for delete to authenticated
  using (public.is_admin());
