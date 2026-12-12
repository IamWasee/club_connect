-- Auth-only login flow: any Supabase Auth user gets a Student profile on login.
-- Existing public.users rows with the same email are linked and retain their role.

create or replace function public.ensure_profile()
returns text
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  auth_user record;
  profile_id text;
  display_name text;
begin
  select id, email, raw_user_meta_data into auth_user
  from auth.users
  where id = auth.uid();

  if auth_user.id is null then
    raise exception 'Not authenticated';
  end if;

  select id into profile_id
  from public.users
  where auth_id = auth_user.id
  limit 1;

  if profile_id is not null then
    return profile_id;
  end if;

  select id into profile_id
  from public.users
  where lower(trim(email)) = lower(trim(auth_user.email))
  limit 1;

  if profile_id is not null then
    update public.users
    set auth_id = auth_user.id
    where id = profile_id;
    return profile_id;
  end if;

  profile_id := auth_user.id::text;
  display_name := coalesce(
    nullif(trim(auth_user.raw_user_meta_data->>'display_name'), ''),
    split_part(auth_user.email, '@', 1)
  );

  insert into public.users (id, auth_id, display_name, email, role)
  values (
    profile_id,
    auth_user.id,
    left(display_name, 32),
    lower(auth_user.email),
    'student'
  )
  on conflict (id) do nothing;

  return profile_id;
end
$$;

grant execute on function public.ensure_profile() to authenticated;
