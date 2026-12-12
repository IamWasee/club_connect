-- Let the student council create clubs, and let a club's own officers edit it.
--
-- Two places where the UI offered a control the database then refused. The code
-- was right in both cases; the policy was the thing lagging behind.
--
--   * `canCreateClubs` in src/app/clubs/page.tsx offers "New club" to admin,
--     school_admin AND council — but `admins manage clubs` only allowed
--     `is_admin()`, which is admin/school_admin. A council account saw the
--     button and got "new row violates row-level security policy".
--
--   * `ClubEditor` (the About tab) offers the description and theme colour to
--     that club's president and VP, and the same policy refused them too. Same
--     error, nobody had hit it yet.
--
-- The old policy was FOR ALL, which silently covered update and delete as well,
-- so it is replaced by three explicit ones rather than widened.

create or replace function public.can_create_clubs()
returns boolean language sql stable security definer set search_path = public
as $$
  select coalesce(public.current_app_role() in ('admin', 'school_admin', 'council'), false)
$$;

grant execute on function public.can_create_clubs() to authenticated;

drop policy if exists "admins manage clubs" on public.clubs;

drop policy if exists "admins and council create clubs" on public.clubs;
create policy "admins and council create clubs" on public.clubs
  for insert to authenticated
  with check (public.can_create_clubs());

drop policy if exists "admins and club officers update clubs" on public.clubs;
create policy "admins and club officers update clubs" on public.clubs
  for update to authenticated
  using (public.is_admin() or public.is_club_officer(id))
  with check (public.is_admin() or public.is_club_officer(id));

-- Deleting a club takes its whole feed, roster and calendar with it, so that
-- stays with admins.
drop policy if exists "admins delete clubs" on public.clubs;
create policy "admins delete clubs" on public.clubs
  for delete to authenticated
  using (public.is_admin());

-- A club officer may edit their club's description, colour and artwork. They
-- may not hand out the seats — that is the admin-only Officer assigner, and
-- without this guard a vice president could promote themselves by PATCHing the
-- row directly.
create or replace function public.guard_club_write()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    if new.president_id is distinct from old.president_id
      or new.vp_id is distinct from old.vp_id then
      raise exception 'Only an administrator can change who runs a club';
    end if;
    if new.slug is distinct from old.slug then
      raise exception 'A club''s address cannot be changed';
    end if;
  end if;
  return new;
end
$$;

drop trigger if exists guard_club_write on public.clubs;
create trigger guard_club_write
  before update on public.clubs
  for each row execute function public.guard_club_write();

-- Creating a club immediately writes its officers into club_members. 0015
-- restricted that to admins, council OFFICERS and the club's own officers — so
-- a council account with no council seat could create a club and then fail to
-- staff it. Whoever may create a club may seat its first officers.
drop policy if exists "officers invite members" on public.club_members;
create policy "officers invite members" on public.club_members
  for insert to authenticated
  with check (
    public.is_admin()
    or public.is_council_officer()
    or public.is_club_officer(club_id)
    or public.can_create_clubs()
  );
