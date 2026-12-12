-- 1. Pictures follow the thing they belong to.
--
-- Before: any signed-in student could open any uploaded picture if they had
-- its link, including pictures posted inside clubs they are not in. Now:
--   avatars/…  anyone signed in (avatars appear everywhere)
--   clubs/…    anyone signed in (club logos and banners are on the club list)
--   posts/…    the uploader, or anyone who can see a post or event using it.
--              The posts/events lookups run under those tables' own RLS, so
--              "can see the post" means exactly what it means everywhere else.
drop policy if exists "signed-in users can read media" on storage.objects;
create policy "signed-in users can read media" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'clubconnect-media'
    and (
      (storage.foldername(name))[1] in ('avatars', 'clubs')
      or (
        (storage.foldername(name))[1] = 'posts'
        and (
          (storage.foldername(name))[2] = (select auth.uid())::text
          or exists (select 1 from public.posts p where p.image_url = objects.name)
          or exists (select 1 from public.events e where e.image_url = objects.name)
        )
      )
    )
  );

create index if not exists posts_image_url_idx on public.posts (image_url) where image_url is not null;
create index if not exists events_image_url_idx on public.events (image_url) where image_url is not null;

-- 2. Rate limits on everything a student can create.
--
-- Supabase Auth already limits sign-ins, sign-ups and reset emails. This covers
-- the app's own tables: one trigger, told per table which column says who wrote
-- the row and how many rows that person may add in a window. Admins are exempt
-- and so is the backend (SQL editor, service role).
create or replace function public.enforce_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  who_column text := tg_argv[0];
  max_rows int := tg_argv[1]::int;
  per interval := tg_argv[2]::interval;
  who text;
  recent int;
begin
  if coalesce(auth.role(), '') <> 'authenticated' or public.is_admin() then
    return new;
  end if;
  -- The client sends created_at; a backdated one would dodge the count.
  new := jsonb_populate_record(new, jsonb_build_object('created_at', now()));
  execute format('select ($1).%I::text', who_column) using new into who;
  -- %I quotes the identifiers; the values travel as parameters, never as text.
  execute format(
    'select count(*) from %I.%I where %I::text = $1 and created_at > now() - $2',
    tg_table_schema, tg_table_name, who_column
  ) using who, per into recent;
  if recent >= max_rows then
    raise exception 'Slow down: you can add at most % of these every %. Try again shortly.', max_rows, per
      using errcode = 'P0429';
  end if;
  return new;
end
$$;
revoke execute on function public.enforce_rate_limit() from public, anon, authenticated;

drop trigger if exists rate_limit on public.posts;
create trigger rate_limit before insert on public.posts
  for each row execute function public.enforce_rate_limit('author_id', '10', '10 minutes');

drop trigger if exists rate_limit on public.bug_reports;
create trigger rate_limit before insert on public.bug_reports
  for each row execute function public.enforce_rate_limit('reporter_id', '5', '1 hour');

drop trigger if exists rate_limit on public.events;
create trigger rate_limit before insert on public.events
  for each row execute function public.enforce_rate_limit('created_by', '20', '1 hour');

drop trigger if exists rate_limit on public.club_resources;
create trigger rate_limit before insert on public.club_resources
  for each row execute function public.enforce_rate_limit('created_by', '30', '1 hour');

-- 3. No fake or malformed email addresses in the people list or on cards.
--    Sign-up already requires the address to be on the approved list AND the
--    one-time code (0026); this makes sure what is on the list is a real-shaped
--    address, stored lowercase, and that nobody can slip one in sideways.
alter table public.users
  add constraint users_email_shape check (
    email = lower(trim(email))
    and char_length(email) <= 254
    and email ~ '^[a-z0-9._%+''-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$'
  ),
  add constraint users_public_email_shape check (
    public_email is null
    or public_email ~* '^[a-z0-9._%+''-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$'
  );

-- Nobody signed in may write a users row directly; people are added only by an
-- admin through admin_add_person (which lowercases and checks the address) and
-- claimed only by the sign-up trigger. 0026 revoked these; restate it.
revoke insert on public.users from anon, authenticated;
revoke update (email, auth_id, id, created_at, signup_code) on public.users from anon, authenticated;
