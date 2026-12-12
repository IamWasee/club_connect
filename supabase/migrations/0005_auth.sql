-- Replace the demo's anonymous write access with Auth-backed policies.

alter table public.users add column if not exists auth_id uuid unique;

create or replace function public.current_app_user_id()
returns text language sql stable security definer set search_path = public
as $$ select id from public.users where auth_id = auth.uid() limit 1 $$;

create or replace function public.current_app_role()
returns public.user_role language sql stable security definer set search_path = public
as $$ select role from public.users where auth_id = auth.uid() limit 1 $$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select coalesce(public.current_app_role() = 'admin', false) $$;

create or replace function public.is_council_officer()
returns boolean language sql stable security definer set search_path = public
as $$ select public.is_admin() or exists (
  select 1 from public.council
  where user_id = public.current_app_user_id()
    and role in ('president', 'vice-president')
) $$;

create or replace function public.is_club_officer(target_club_id text)
returns boolean language sql stable security definer set search_path = public
as $$ select public.is_admin() or exists (
  select 1 from public.clubs
  where id = target_club_id
    and public.current_app_user_id() in (president_id, vp_id)
) $$;

create or replace function public.is_club_member(target_club_id text)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (
  select 1 from public.club_members
  where club_id = target_club_id
    and user_id = public.current_app_user_id()
    and status = 'accepted'
) $$;

create or replace function public.ensure_profile()
returns text language plpgsql security definer set search_path = public, auth
as $$
declare
  auth_user record;
  profile_id text;
  display_name text;
begin
  select id, email, raw_user_meta_data into auth_user
    from auth.users where id = auth.uid();
  if auth_user.id is null then raise exception 'Not authenticated'; end if;

  select id into profile_id from public.users
    where auth_id is null and lower(email) = lower(auth_user.email) limit 1;
  if profile_id is not null then
    update public.users set auth_id = auth_user.id where id = profile_id;
    return profile_id;
  end if;

  profile_id := auth_user.id::text;
  display_name := coalesce(
    nullif(trim(auth_user.raw_user_meta_data->>'display_name'), ''),
    split_part(auth_user.email, '@', 1)
  );
  insert into public.users (id, auth_id, display_name, email, role)
    values (profile_id, auth_user.id, left(display_name, 32), lower(auth_user.email), 'student')
    on conflict (auth_id) do nothing;
  return profile_id;
end
$$;

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on function public.ensure_profile() from anon;
grant execute on function public.ensure_profile() to authenticated;

do $$
declare table_name text;
begin
  foreach table_name in array array[
    'users', 'clubs', 'club_members', 'posts', 'reactions', 'events',
    'event_signups', 'council', 'poll_votes', 'club_resources'
  ] loop
    execute format('drop policy if exists "demo open access" on public.%I', table_name);
  end loop;
end $$;

create policy "authenticated users can read profiles" on public.users
  for select to authenticated using (auth.uid() is not null);
create policy "users can update themselves" on public.users
  for update to authenticated using (auth_id = auth.uid() or public.is_admin())
  with check (auth_id = auth.uid() or public.is_admin());
create policy "users can delete themselves" on public.users
  for delete to authenticated using (auth_id = auth.uid() or public.is_admin());

create policy "authenticated users can read clubs" on public.clubs
  for select to authenticated using (auth.uid() is not null);
create policy "admins manage clubs" on public.clubs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "authenticated users can read memberships" on public.club_members
  for select to authenticated using (auth.uid() is not null);
create policy "memberships are invitation controlled" on public.club_members
  for insert to authenticated with check (
    user_id = public.current_app_user_id() or invited_by_id = public.current_app_user_id() or public.is_admin()
  );
create policy "officers manage memberships" on public.club_members
  for update using (public.is_club_officer(club_id)) with check (public.is_club_officer(club_id));
create policy "members can leave" on public.club_members
  for delete using (user_id = public.current_app_user_id() or public.is_club_officer(club_id));

create policy "users can read visible posts" on public.posts
  for select to authenticated using (
    status = 'published' or author_id = public.current_app_user_id() or public.is_admin()
    or (club_id is not null and public.is_club_officer(club_id))
  );
create policy "users can create their own posts" on public.posts
  for insert to authenticated with check (
    author_id = public.current_app_user_id() and (
      (club_id is null and public.is_council_officer())
      or (club_id is not null and (public.is_club_officer(club_id) or public.is_club_member(club_id)))
    )
  );
create policy "authors and officers can update posts" on public.posts
  for update using (
    author_id = public.current_app_user_id() or public.is_admin()
    or (club_id is not null and public.is_club_officer(club_id))
  ) with check (
    author_id = public.current_app_user_id() or public.is_admin()
    or (club_id is not null and public.is_club_officer(club_id))
  );
create policy "authors and officers can delete posts" on public.posts
  for delete using (
    author_id = public.current_app_user_id() or public.is_admin()
    or (club_id is not null and public.is_club_officer(club_id))
  );

create policy "authenticated users can read reactions" on public.reactions
  for select to authenticated using (auth.uid() is not null);
create policy "users manage their reactions" on public.reactions
  for all to authenticated using (user_id = public.current_app_user_id())
  with check (user_id = public.current_app_user_id());

create policy "authenticated users can read events" on public.events
  for select to authenticated using (auth.uid() is not null);
create policy "officers create events" on public.events
  for insert to authenticated with check (
    created_by = public.current_app_user_id()
    and (public.is_council_officer() or (club_id is not null and public.is_club_officer(club_id)))
  );
create policy "event owners and officers manage events" on public.events
  for all to authenticated using (
    created_by = public.current_app_user_id() or public.is_council_officer()
    or (club_id is not null and public.is_club_officer(club_id))
  ) with check (
    created_by = public.current_app_user_id() or public.is_council_officer()
    or (club_id is not null and public.is_club_officer(club_id))
  );

create policy "users can read signups" on public.event_signups
  for select to authenticated using (auth.uid() is not null);
create policy "users manage their signups" on public.event_signups
  for all to authenticated using (user_id = public.current_app_user_id())
  with check (user_id = public.current_app_user_id());

create policy "authenticated users can read council" on public.council
  for select to authenticated using (auth.uid() is not null);
create policy "admins manage council" on public.council
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "users can read poll votes" on public.poll_votes
  for select to authenticated using (auth.uid() is not null);
create policy "users manage their poll votes" on public.poll_votes
  for all to authenticated using (user_id = public.current_app_user_id())
  with check (user_id = public.current_app_user_id());

create policy "users can read resources" on public.club_resources
  for select to authenticated using (auth.uid() is not null);
create policy "club officers manage resources" on public.club_resources
  for all to authenticated using (public.is_club_officer(club_id))
  with check (created_by = public.current_app_user_id() and public.is_club_officer(club_id));
