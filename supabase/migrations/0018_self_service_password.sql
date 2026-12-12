-- Let an approved person set their own password.
--
-- Until now an administrator had to do two separate things per student: add the
-- row to public.users AND hand-create the Supabase Auth user with a password in
-- the dashboard. That does not scale past a handful of testers, and it means an
-- adult picks and knows every student's first password.
--
-- Now the admin does only the first half. The student opens the app, chooses
-- "First time here", and sets their own password. Nobody else ever knows it.
--
-- The gate is a BEFORE INSERT trigger on auth.users rather than a "is this
-- email approved?" function the browser can call. That distinction matters:
-- a callable check is an enumeration oracle over a list of minors, answerable
-- an unlimited number of times. Enforcing at account creation instead means
-- probing requires a real sign-up attempt, which Supabase rate-limits and which
-- sends mail — far harder to abuse, and the rule cannot be skipped by calling
-- signUp directly.
--
-- BOOTSTRAP: this blocks EVERY new auth user, including ones you create by hand
-- in the dashboard, unless a matching public.users row exists with no auth_id.
-- So the order is always: insert the public.users row first, then let them
-- register (or create the auth user yourself). If you ever lock yourself out
-- entirely, disable the trigger, add your row, and enable it again:
--
--   alter table auth.users disable trigger enforce_invite_on_signup;
--   -- add your public.users row, create the auth user
--   alter table auth.users enable trigger enforce_invite_on_signup;

create or replace function public.enforce_invite_on_signup()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not exists (
    select 1
    from public.users
    where lower(trim(email)) = lower(trim(new.email))
      and auth_id is null
  ) then
    raise exception 'This email is not on the approved account list'
      using errcode = 'check_violation';
  end if;
  return new;
end
$$;

drop trigger if exists enforce_invite_on_signup on auth.users;
create trigger enforce_invite_on_signup
  before insert on auth.users
  for each row execute function public.enforce_invite_on_signup();

-- The old RPC is now redundant: the trigger enforces the same list at the only
-- point that matters. 0015 already took it away from anon; drop it outright so
-- nothing grows a dependency on an oracle.
drop function if exists public.can_initialize_account(text);
