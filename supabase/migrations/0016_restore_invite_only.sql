-- Restore invite-only sign-in. Supersedes 0014_auth_users_can_login.sql.
--
-- 0014 removed the approved-list check, so any Supabase Auth user was handed a
-- Student profile on first login. With self-signup enabled in the Auth settings
-- that means anyone on the internet could register and land inside the school.
-- For a roll of minors the default has to be the other way round: a person can
-- only become a student here if a name and school address were already put on
-- the list by an admin.
--
-- 0014 also dropped 0013's `auth_id is null` guard when matching by email, so a
-- second Auth account with the same address would silently take over a profile
-- that already belonged to someone. That guard comes back too.
--
-- TO ADD TESTERS, run this for each of them before they try to sign in:
--
--   insert into public.users (id, display_name, email, role)
--   values (gen_random_uuid()::text, 'Ada Lovelace', 'ada@school.edu', 'student')
--   on conflict do nothing;
--
-- Then have them register with that exact address. Sign-up in the Supabase
-- dashboard can stay on: an unapproved address can authenticate but will be
-- refused a profile, and sees "This email is not on the approved account list".

create or replace function public.ensure_profile()
returns text
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  auth_user record;
  profile_id text;
begin
  select id, email into auth_user from auth.users where id = auth.uid();
  if auth_user.id is null then
    raise exception 'Not authenticated';
  end if;

  -- Already linked: nothing to do.
  select id into profile_id from public.users
    where auth_id = auth_user.id
    limit 1;
  if profile_id is not null then
    return profile_id;
  end if;

  -- Claim an approved, unclaimed row. `auth_id is null` is what stops a second
  -- account with the same address from taking over an existing student.
  select id into profile_id from public.users
    where auth_id is null
      and lower(trim(email)) = lower(trim(auth_user.email))
    limit 1;

  if profile_id is null then
    raise exception 'This email is not on the approved account list';
  end if;

  update public.users set auth_id = auth_user.id where id = profile_id;
  return profile_id;
end
$$;

revoke all on function public.ensure_profile() from anon;
grant execute on function public.ensure_profile() to authenticated;
