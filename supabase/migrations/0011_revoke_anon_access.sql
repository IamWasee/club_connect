-- Security repair for databases that previously ran 0002 or 0004.
-- Anonymous clients must not have table CRUD access.

do $$
declare table_name text;
begin
  foreach table_name in array array[
    'users', 'clubs', 'club_members', 'posts', 'reactions', 'events',
    'event_signups', 'council', 'poll_votes', 'club_resources', 'council_roles'
  ] loop
    execute format('drop policy if exists "demo open access" on public.%I', table_name);
    execute format('revoke all on table public.%I from anon', table_name);
  end loop;
end $$;

revoke all on all sequences in schema public from anon;

-- This function is intentionally callable before login, but returns only a
-- boolean indicating whether an approved email may initialize its password.
revoke all on function public.can_initialize_account(text) from anon;
grant execute on function public.can_initialize_account(text) to anon;
