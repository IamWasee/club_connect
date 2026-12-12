-- Security audit, 2026-12-11. Each block closes one finding.

-- 1. Council president/VP seats could be handed out by any council officer.
--    The old guard only stopped you changing your OWN seat, so a VP could make a
--    friend president (who could then make the VP president back), or quietly
--    delete the real president's seat. The two top seats are now an admin's call.
create or replace function public.guard_council_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- The dashboard SQL editor and the service role act as the school itself.
  if coalesce(auth.role(), '') not in ('authenticated', 'anon') or public.is_admin() then
    return coalesce(new, old);
  end if;

  if tg_op in ('UPDATE', 'DELETE') and old.role in ('president', 'vice-president') then
    raise exception 'Only an admin can change the council president or vice president';
  end if;
  if tg_op in ('INSERT', 'UPDATE') and new.role in ('president', 'vice-president') then
    raise exception 'Only an admin can appoint the council president or vice president';
  end if;
  if tg_op = 'UPDATE' and new.user_id = public.current_app_user_id() and new.role is distinct from old.role then
    raise exception 'You cannot change your own council seat';
  end if;
  if tg_op = 'INSERT' and new.user_id = public.current_app_user_id() then
    raise exception 'You cannot give yourself a council seat';
  end if;
  return coalesce(new, old);
end
$$;

drop trigger if exists guard_council_write on public.council;
create trigger guard_council_write
  before insert or update or delete on public.council
  for each row execute function public.guard_council_write();

-- 2. A council officer counted as an officer of EVERY club, so they could add
--    themselves (or anyone) straight into any club as an accepted member and
--    read its private posts and resources. They may still invite people into
--    any club, but an invitation now has to be accepted by the person invited,
--    and they cannot let themselves in.
create or replace function public.guard_club_member_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  club_officer boolean := public.is_club_officer(coalesce(new.club_id, old.club_id));
  me text := public.current_app_user_id();
begin
  if tg_op = 'INSERT' then
    if club_officer then
      return new;
    end if;
    if new.user_id = me then
      -- Your own row is always a request for the president or VP to answer.
      new.status := 'requested';
      new.role := 'member';
      new.invited_by_id := null;
    elsif public.is_council_officer() then
      new.status := 'invited';
      new.role := 'member';
      new.invited_by_id := me;
    else
      raise exception 'Only this club''s officers can invite someone';
    end if;
    return new;
  end if;

  if not club_officer then
    if new.user_id is distinct from old.user_id
      or new.club_id is distinct from old.club_id
      or new.role is distinct from old.role then
      raise exception 'Only this club''s officers can change a membership';
    end if;
    if new.status is distinct from old.status
      and not (old.status = 'invited' and new.status = 'accepted') then
      raise exception 'Only this club''s president or vice president can accept a request to join';
    end if;
  end if;
  return new;
end
$$;

-- 3. A school admin could delete a full admin's account.
drop policy if exists "users can delete themselves" on public.users;
create policy "users can delete themselves" on public.users
  for delete to authenticated
  using (
    auth_id = (select auth.uid())
    or public.is_full_admin()
    or (public.is_admin() and role not in ('admin', 'school_admin'))
  );

-- 4. Uploads had no size or type limit: anyone signed in could store a 5 GB file
--    or an HTML page in the bucket. The app only ever uploads compressed JPEGs.
update storage.buckets
set file_size_limit = 5 * 1024 * 1024,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
where id = 'clubconnect-media';

-- 5. Free-text fields with no length limit, and profile/post pictures that could
--    point at any outside server (a tracking pixel that logs who viewed them).
alter table public.users
  add constraint users_instagram_len check (instagram is null or char_length(instagram) <= 60),
  add constraint users_facebook_len check (facebook is null or char_length(facebook) <= 100),
  add constraint users_public_email_len check (public_email is null or char_length(public_email) <= 120),
  add constraint users_pfp_url_ours check (
    pfp_url is null
    or (char_length(pfp_url) <= 4000
        and (pfp_url not ilike 'http%' or pfp_url ilike 'https://pqhqntpcbdsapcxkwfgp.supabase.co/%'))
  );
alter table public.posts
  add constraint posts_image_url_ours check (
    image_url is null
    or (char_length(image_url) <= 2000
        and (image_url not ilike 'http%' or image_url ilike 'https://pqhqntpcbdsapcxkwfgp.supabase.co/%'))
  );
alter table public.events
  add constraint events_title_len check (char_length(trim(title)) between 1 and 120),
  add constraint events_description_len check (description is null or char_length(description) <= 5000),
  add constraint events_location_len check (location is null or char_length(location) <= 160);
alter table public.club_resources
  add constraint club_resources_url_len check (url is null or char_length(url) <= 1000);

-- 6. Every helper function was callable by signed-out visitors through
--    /rest/v1/rpc. None leaked anything (they answer "false" for a visitor), but
--    nothing a visitor does needs them. Trigger functions need no EXECUTE grant
--    at all to fire, so nobody gets one.
revoke execute on all functions in schema public from public, anon;
revoke execute on function
  public.guard_post_write(), public.guard_club_member_write(), public.guard_council_write(),
  public.enforce_invite_on_signup(), public.rls_auto_enable(), public.new_signup_code()
  from authenticated;
alter default privileges in schema public revoke execute on functions from public, anon;
-- What signed-in people do need: the helpers RLS policies call, and the RPCs.
grant execute on function
  public.current_app_role(), public.current_app_user_id(), public.is_admin(),
  public.is_full_admin(), public.is_board_poster(), public.is_club_member(text),
  public.is_club_officer(text), public.is_council_officer(),
  public.is_current_council_member(), public.may_publish_in(text),
  public.ensure_profile(), public.my_contact(), public.find_person_by_email(text),
  public.admin_people(), public.admin_add_person(text, text, public.user_role),
  public.admin_new_code(text)
  to authenticated, service_role;

-- 7. bug_reports still carried the default table grants for signed-out visitors
--    (RLS stopped them, but the grant should not be there).
revoke all on public.bug_reports from anon;
