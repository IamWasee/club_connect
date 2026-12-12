-- Close four gaps left open by 0005 and 0008.
--
-- The common thread: a PostgreSQL RLS `with check` only ever sees the NEW row.
-- It cannot say "this column did not change", and multiple permissive policies
-- for the same command are OR'd together — so a narrow policy sitting beside a
-- broad one grants nothing extra, it just gets ignored. Both facts made the
-- permission model look tighter than it was. Where a rule is about a *change*
-- rather than about a row, it is written as a BEFORE trigger below.

-- ---------------------------------------------------------------- events ---
-- Was: "officers create events" (narrow, FOR INSERT) sat alongside "event
-- owners and officers manage events" (FOR ALL). FOR ALL covers INSERT, the two
-- were OR'd, and the second accepts `created_by = me` — so every authenticated
-- student could create a school-wide event. Split the broad policy so INSERT is
-- governed by the officer rule alone.

drop policy if exists "event owners and officers manage events" on public.events;

drop policy if exists "event owners and officers update events" on public.events;
create policy "event owners and officers update events" on public.events
  for update to authenticated
  using (
    created_by = public.current_app_user_id() or public.is_council_officer()
    or (club_id is not null and public.is_club_officer(club_id))
  )
  with check (
    created_by = public.current_app_user_id() or public.is_council_officer()
    or (club_id is not null and public.is_club_officer(club_id))
  );

drop policy if exists "event owners and officers delete events" on public.events;
create policy "event owners and officers delete events" on public.events
  for delete to authenticated
  using (
    created_by = public.current_app_user_id() or public.is_council_officer()
    or (club_id is not null and public.is_club_officer(club_id))
  );

-- ----------------------------------------------------------------- posts ---
-- Was: an author could update their own row with no column guard, so a club
-- member could flip their own submission from 'pending' to 'published' and skip
-- review entirely. Editing your own words stays allowed; changing the verdict,
-- the author, the club or the pin does not.

create or replace function public.may_publish_in(target_club_id text)
returns boolean language sql stable security definer set search_path = public
as $$
  select case
    when target_club_id is null then public.is_council_officer()
    else public.is_club_officer(target_club_id)
  end
$$;

create or replace function public.guard_post_write()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    -- A member's submission is pending whatever the client asked for. Forcing
    -- the value rather than raising keeps an honest client working unchanged.
    if new.status <> 'pending' and not public.may_publish_in(new.club_id) then
      new.status := 'pending';
    end if;
    if new.pinned and not public.may_publish_in(new.club_id) then
      new.pinned := false;
    end if;
    return new;
  end if;

  if new.author_id is distinct from old.author_id then
    raise exception 'A post cannot change author';
  end if;
  if new.club_id is distinct from old.club_id then
    raise exception 'A post cannot move between clubs';
  end if;
  if new.status is distinct from old.status and not public.may_publish_in(old.club_id) then
    raise exception 'Only this club''s president or vice president can rule on a submission';
  end if;
  if new.pinned is distinct from old.pinned and not public.may_publish_in(old.club_id) then
    raise exception 'Only officers can pin a post';
  end if;
  return new;
end
$$;

drop trigger if exists guard_post_write on public.posts;
create trigger guard_post_write
  before insert or update on public.posts
  for each row execute function public.guard_post_write();

-- --------------------------------------------------------- club members ---
-- Was: the insert policy accepted `user_id = me` with no check on `status`, so
-- anyone could write themselves an 'accepted' membership in any club and then
-- post there. Membership now starts as an officer's invitation; the student's
-- half of the exchange is accepting it, which is an UPDATE.

drop policy if exists "memberships are invitation controlled" on public.club_members;

drop policy if exists "officers invite members" on public.club_members;
create policy "officers invite members" on public.club_members
  for insert to authenticated
  with check (
    public.is_admin()
    or public.is_council_officer()
    or public.is_club_officer(club_id)
  );

drop policy if exists "members answer their own invitation" on public.club_members;
create policy "members answer their own invitation" on public.club_members
  for update to authenticated
  using (user_id = public.current_app_user_id())
  with check (user_id = public.current_app_user_id());

create or replace function public.guard_club_member_write()
returns trigger language plpgsql security definer set search_path = public
as $$
declare acting_officer boolean := public.is_admin()
  or public.is_council_officer()
  or public.is_club_officer(coalesce(new.club_id, old.club_id));
begin
  if tg_op = 'INSERT' then
    if new.status = 'accepted' and not acting_officer then
      new.status := 'invited';
    end if;
    if new.role = 'officer' and not acting_officer then
      new.role := 'member';
    end if;
    return new;
  end if;

  if not acting_officer then
    -- A student may accept or decline. They may not promote themselves, move
    -- their membership to another club, or hand it to someone else.
    if new.user_id is distinct from old.user_id
      or new.club_id is distinct from old.club_id
      or new.role is distinct from old.role then
      raise exception 'Only this club''s officers can change a membership';
    end if;
    if new.status is distinct from old.status and new.status <> 'accepted' then
      raise exception 'An invitation can only be accepted or declined';
    end if;
  end if;
  return new;
end
$$;

drop trigger if exists guard_club_member_write on public.club_members;
create trigger guard_club_member_write
  before insert or update on public.club_members
  for each row execute function public.guard_club_member_write();

-- --------------------------------------------------------------- council ---
-- Was: 0008 opened council seat management to any council member, so a plain
-- member could set their own row to 'president', become a council officer, and
-- gain the Board and school-wide events. Management goes back to admins and the
-- council's own two officers, and nobody may change their own seat.

drop policy if exists "council can manage council seats" on public.council;

drop policy if exists "admins and council officers manage seats" on public.council;
create policy "admins and council officers manage seats" on public.council
  for all to authenticated
  using (public.is_admin() or public.is_council_officer())
  with check (public.is_admin() or public.is_council_officer());

-- Creating a role LABEL stays open to any council member: it writes a string
-- into a lookup table and grants nobody anything. Assigning a SEAT is the part
-- that confers power, and that is what moved above. The council page already
-- offers label creation to the whole council, so this keeps the UI honest.

create or replace function public.guard_council_write()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
    and new.user_id = public.current_app_user_id()
    and new.role is distinct from old.role
    and not public.is_admin() then
    raise exception 'You cannot change your own council seat';
  end if;
  if tg_op = 'INSERT'
    and new.user_id = public.current_app_user_id()
    and not public.is_admin() then
    raise exception 'You cannot give yourself a council seat';
  end if;
  return new;
end
$$;

drop trigger if exists guard_council_write on public.council;
create trigger guard_council_write
  before insert or update on public.council
  for each row execute function public.guard_council_write();

-- ------------------------------------------------- enumeration oracle ---
-- `can_initialize_account` answers "is this address on the school roll?" to
-- anyone who asks. That is a membership oracle for a list of minors. Sign-in
-- does not need it — `ensure_profile` already refuses an unapproved address
-- after authentication — so anon loses it.

revoke all on function public.can_initialize_account(text) from anon;

-- ------------------------------------------------------ admin moderation ---
-- Reactions, poll votes and signups were writable only by their own author, so
-- an admin could neither moderate an abusive reaction nor actually complete the
-- "erase everything" they were offered — the deletes were silently filtered to
-- nothing. Give admins the delete they were already being promised.

drop policy if exists "admins delete any reaction" on public.reactions;
create policy "admins delete any reaction" on public.reactions
  for delete to authenticated using (public.is_admin());

drop policy if exists "admins delete any poll vote" on public.poll_votes;
create policy "admins delete any poll vote" on public.poll_votes
  for delete to authenticated using (public.is_admin());

drop policy if exists "admins delete any signup" on public.event_signups;
create policy "admins delete any signup" on public.event_signups
  for delete to authenticated using (public.is_admin());
