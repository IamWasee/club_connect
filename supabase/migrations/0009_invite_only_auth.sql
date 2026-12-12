-- Invite-only authentication. Only emails already present in public.users may
-- initialize a Supabase Auth account.

create or replace function public.can_initialize_account(requested_email text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.users
    where lower(trim(email)) = lower(trim(requested_email))
      and auth_id is null
  )
$$;

grant execute on function public.can_initialize_account(text) to anon, authenticated;

create or replace function public.ensure_profile()
returns text language plpgsql security definer set search_path = public, auth
as $$
declare
  auth_user record;
  profile_id text;
begin
  select id, email into auth_user from auth.users where id = auth.uid();
  if auth_user.id is null then raise exception 'Not authenticated'; end if;

  select id into profile_id from public.users
    where auth_id = auth_user.id limit 1;
  if profile_id is not null then return profile_id; end if;

  select id into profile_id from public.users
    where auth_id is null and lower(trim(email)) = lower(trim(auth_user.email)) limit 1;
  if profile_id is null then raise exception 'This email is not on the approved account list'; end if;

  update public.users set auth_id = auth_user.id where id = profile_id;
  return profile_id;
end
$$;

grant execute on function public.ensure_profile() to authenticated;
