-- Community suggestions from the first round of testers.
--
--   1. Any Student Council member (not just its president and VP) can post on
--      the Board, alongside admins.
--   2. Only admins can delete posts, events and resources. Authors and officers
--      can still edit and rule on submissions; removing content is an admin act.
--   3. A club's Discussions and Resources are for its members. Everyone else
--      sees the club's Overview only. This is enforced here, so hiding the tabs
--      in the app is a courtesy rather than the protection.
--   4. A student can ask to join a club. The club's president or vice president
--      accepts or declines. Invitations still work the other way round.
--
-- Run 0023 first: it adds the 'requested' membership state used below.
-- Every statement drops before it creates, so this file can be re-run safely.

-- ------------------------------------------------------ who posts the Board ---
create or replace function public.is_board_poster()
returns boolean language sql stable security definer set search_path = public
as $$
  select public.is_admin()
      or public.is_current_council_member()
      or coalesce(public.current_app_role() = 'council', false)
$$;

grant execute on function public.is_board_poster() to authenticated;

-- 0015's trigger asks this whether a post may go straight to published. The
-- Board answer moves from "council officer" to "any council member".
create or replace function public.may_publish_in(target_club_id text)
returns boolean language sql stable security definer set search_path = public
as $$
  select case
    when target_club_id is null then public.is_board_poster()
    else public.is_club_officer(target_club_id)
  end
$$;

drop policy if exists "users can create their own posts" on public.posts;
create policy "users can create their own posts" on public.posts
  for insert to authenticated
  with check (
    author_id = public.current_app_user_id() and (
      (club_id is null and public.is_board_poster())
      or (club_id is not null and (public.is_club_officer(club_id) or public.is_club_member(club_id)))
    )
  );

-- ----------------------------------------------------- who reads club posts ---
-- Board posts: everyone signed in. Club posts: that club's members (published
-- ones, plus their own submissions) and its officers (everything, for review).
-- Admins see all of it.
drop policy if exists "users can read visible posts" on public.posts;
create policy "users can read visible posts" on public.posts
  for select to authenticated
  using (
    public.is_admin()
    or author_id = public.current_app_user_id()
    or (club_id is null and status = 'published')
    or (club_id is not null and public.is_club_officer(club_id))
    or (club_id is not null and status = 'published' and public.is_club_member(club_id))
  );

-- ------------------------------------------------------ only admins delete ---
drop policy if exists "authors and officers can delete posts" on public.posts;
drop policy if exists "admins delete posts" on public.posts;
create policy "admins delete posts" on public.posts
  for delete to authenticated
  using (public.is_admin());

drop policy if exists "event owners and officers delete events" on public.events;
drop policy if exists "admins delete events" on public.events;
create policy "admins delete events" on public.events
  for delete to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------- club resources ---
-- Was one FOR ALL policy for officers plus open reading. Split, so reading is
-- members-only and deleting is admins-only.
drop policy if exists "users can read resources" on public.club_resources;
drop policy if exists "club officers manage resources" on public.club_resources;
drop policy if exists "members read resources" on public.club_resources;
drop policy if exists "officers add resources" on public.club_resources;
drop policy if exists "officers edit resources" on public.club_resources;
drop policy if exists "admins delete resources" on public.club_resources;

create policy "members read resources" on public.club_resources
  for select to authenticated
  using (public.is_club_officer(club_id) or public.is_club_member(club_id));

create policy "officers add resources" on public.club_resources
  for insert to authenticated
  with check (created_by = public.current_app_user_id() and public.is_club_officer(club_id));

create policy "officers edit resources" on public.club_resources
  for update to authenticated
  using (public.is_club_officer(club_id))
  with check (public.is_club_officer(club_id));

create policy "admins delete resources" on public.club_resources
  for delete to authenticated
  using (public.is_admin());

-- ------------------------------------------------------ requests to join ---
-- Anyone may write a membership row for themselves; the trigger below turns
-- it into a request whatever the client sent, so a student cannot insert
-- themselves as 'accepted'. Officers and admins can still invite.
drop policy if exists "officers invite members" on public.club_members;
create policy "officers invite members" on public.club_members
  for insert to authenticated
  with check (
    public.is_admin()
    or public.is_council_officer()
    or public.is_club_officer(club_id)
    or user_id = public.current_app_user_id()
  );

create or replace function public.guard_club_member_write()
returns trigger language plpgsql security definer set search_path = public
as $$
declare acting_officer boolean := public.is_admin()
  or public.is_council_officer()
  or public.is_club_officer(coalesce(new.club_id, old.club_id));
begin
  if tg_op = 'INSERT' then
    if not acting_officer then
      -- The only row a non-officer can create is their own request to join.
      if new.user_id is distinct from public.current_app_user_id() then
        raise exception 'Only this club''s officers can invite someone';
      end if;
      new.status := 'requested';
      new.role := 'member';
      new.invited_by_id := null;
    end if;
    return new;
  end if;

  if not acting_officer then
    if new.user_id is distinct from old.user_id
      or new.club_id is distinct from old.club_id
      or new.role is distinct from old.role then
      raise exception 'Only this club''s officers can change a membership';
    end if;
    -- A student may accept an invitation. They may not approve their own
    -- request to join — that is the president's or vice president's call.
    if new.status is distinct from old.status
      and not (old.status = 'invited' and new.status = 'accepted') then
      raise exception 'Only this club''s president or vice president can accept a request to join';
    end if;
  end if;
  return new;
end
$$;

-- Leaving a club, declining an invitation, and an officer declining a
-- request all remove a membership row. That is not content, so it stays with
-- the person themselves and the club's officers rather than admins alone.
drop policy if exists "members can leave" on public.club_members;
create policy "members can leave" on public.club_members
  for delete to authenticated
  using (user_id = public.current_app_user_id() or public.is_club_officer(club_id));
