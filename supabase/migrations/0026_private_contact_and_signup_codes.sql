-- Private contact details, sign-up codes, and the admin console's functions.
--
-- 1. EMAIL AND PHONE WERE READABLE BY EVERY SIGNED-IN USER.
--    `users` had a table-wide SELECT grant and a policy of "any signed-in
--    user", so any student could list every student's school email and phone
--    number, and realtime pushed whole rows (email included) to every client.
--    Now `authenticated` may only select the public columns; a person reads
--    their own contact details through my_contact(), and admins read everyone's
--    through admin_people(). `users` also leaves the realtime publication.
--
-- 2. SIGN-UP HAD NO VERIFICATION.
--    Email confirmation is off (the built-in mailer only reaches the project
--    team), so the approved list was the only gate: anyone who knew an approved
--    student's address could register first and become them. Now each approved,
--    unregistered person has a one-time code that an admin hands them. The
--    auth.users BEFORE INSERT trigger refuses a sign-up whose code does not
--    match, and claiming the row clears the code.
--
-- 3. ADMINS HAD NO WAY TO ADD PEOPLE except raw SQL. admin_add_person() and
--    admin_new_code() back the admin console.

-- ------------------------------------------------------------ 1. privacy

revoke all on public.users from anon;
revoke select, insert, update, truncate, trigger, references on public.users from authenticated;

grant select (
  id, auth_id, display_name, pfp_url, role, bio, instagram, facebook,
  public_email, contribution, grade, section, profile_completed, created_at
) on public.users to authenticated;

grant update (
  display_name, pfp_url, role, bio, instagram, facebook, public_email,
  contribution, grade, section, phone, profile_completed
) on public.users to authenticated;

-- Column grants survive a table-level revoke, so take the private ones off
-- explicitly as well.
revoke select (email, phone), insert (email, phone, role, auth_id, id),
       update (email, auth_id, id, created_at)
  on public.users from authenticated;

-- DELETE stays (RLS: yourself, or an admin).

-- Nobody signed in should be able to TRUNCATE (it skips RLS) or add triggers.
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;

do $$
begin
  if exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'users'
  ) then
    alter publication supabase_realtime drop table public.users;
  end if;
end
$$;

create or replace function public.my_contact()
returns table (email text, phone text)
language sql
stable
security definer
set search_path = public
as $$
  select u.email, u.phone from public.users u where u.auth_id = auth.uid() limit 1
$$;

revoke all on function public.my_contact() from public, anon;
grant execute on function public.my_contact() to authenticated;

-- An officer inviting someone types their full school address; this answers
-- with the matching person's id and nothing else. Only admins and people who
-- run a club may ask.
create or replace function public.find_person_by_email(target_email text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  found text;
begin
  if not (
    public.is_admin()
    or exists (
      select 1 from public.clubs c
      where c.president_id = public.current_app_user_id()
         or c.vp_id = public.current_app_user_id()
    )
  ) then
    raise exception 'Only club officers and admins can look people up';
  end if;

  select u.id into found
  from public.users u
  where lower(trim(u.email)) = lower(trim(target_email))
  limit 1;

  return found;
end
$$;

revoke all on function public.find_person_by_email(text) from public, anon;
grant execute on function public.find_person_by_email(text) to authenticated;

-- ------------------------------------------------------- 2. sign-up codes

alter table public.users add column if not exists signup_code text;
-- (No grant: the column is invisible to `authenticated`.)

create or replace function public.new_signup_code()
returns text
language sql
volatile
set search_path = public
as $$
  -- 8 characters from an alphabet without 0/O/1/I/L: about 10^12 choices.
  select string_agg(
    substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), ''
  )
  from generate_series(1, 8)
$$;

revoke all on function public.new_signup_code() from public, anon, authenticated;

create or replace function public.enforce_invite_on_signup()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  supplied text := upper(trim(coalesce(new.raw_user_meta_data ->> 'signup_code', '')));
begin
  if not exists (
    select 1
    from public.users
    where lower(trim(email)) = lower(trim(new.email))
      and auth_id is null
      and signup_code is not null
      and signup_code = supplied
  ) then
    raise exception 'This email is not on the approved account list, or the sign-up code is wrong'
      using errcode = 'check_violation';
  end if;
  return new;
end
$$;

-- ensure_profile claims the row; the code is single-use, so clear it then.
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

  select id into profile_id from public.users where auth_id = auth_user.id limit 1;
  if profile_id is not null then
    return profile_id;
  end if;

  select id into profile_id from public.users
    where auth_id is null
      and lower(trim(email)) = lower(trim(auth_user.email))
    limit 1;

  if profile_id is null then
    raise exception 'This email is not on the approved account list';
  end if;

  update public.users set auth_id = auth_user.id, signup_code = null where id = profile_id;
  return profile_id;
end
$$;

-- ------------------------------------------------------ 3. admin console

create or replace function public.admin_people()
returns table (
  id text,
  display_name text,
  email text,
  role public.user_role,
  grade smallint,
  section text,
  phone text,
  registered boolean,
  signup_code text,
  last_sign_in_at timestamptz,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;

  return query
    select u.id, u.display_name, u.email, u.role, u.grade, u.section, u.phone,
           u.auth_id is not null, u.signup_code, a.last_sign_in_at, u.created_at
    from public.users u
    left join auth.users a on a.id = u.auth_id
    order by u.auth_id is not null, u.display_name;
end
$$;

revoke all on function public.admin_people() from public, anon;
grant execute on function public.admin_people() to authenticated;

-- Add someone to the approved list and hand back their one-time code.
-- School admins may add students and council; only a full admin adds admins.
create or replace function public.admin_add_person(
  person_email text,
  person_name text,
  person_role public.user_role default 'student'
)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  clean_email text := lower(trim(person_email));
  clean_name text := regexp_replace(trim(person_name), '\s+', ' ', 'g');
  code text := public.new_signup_code();
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  if person_role in ('admin', 'school_admin') and not public.is_full_admin() then
    raise exception 'Only a full admin can add another admin';
  end if;
  if clean_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(clean_email) > 254 then
    raise exception 'That does not look like an email address';
  end if;
  if length(clean_name) < 2 or length(clean_name) > 60 then
    raise exception 'Names are 2 to 60 characters';
  end if;
  if exists (select 1 from public.users where lower(trim(email)) = clean_email) then
    raise exception 'That address is already on the list';
  end if;

  insert into public.users (id, display_name, email, role, signup_code)
  values (gen_random_uuid()::text,
          clean_name, clean_email, person_role, code);

  return code;
end
$$;

revoke all on function public.admin_add_person(text, text, public.user_role) from public, anon;
grant execute on function public.admin_add_person(text, text, public.user_role) to authenticated;

-- A fresh code for someone who has not registered yet (lost it, or was
-- added before codes existed).
create or replace function public.admin_new_code(person_id text)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  code text := public.new_signup_code();
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;

  update public.users set signup_code = code
  where id = person_id and auth_id is null;

  if not found then
    raise exception 'That person has already registered';
  end if;
  return code;
end
$$;

revoke all on function public.admin_new_code(text) from public, anon;
grant execute on function public.admin_new_code(text) to authenticated;
