-- Fix infinite recursion in the council RLS policy created by 0008.

create or replace function public.is_current_council_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.council
    where user_id = public.current_app_user_id()
  )
$$;

grant execute on function public.is_current_council_member() to authenticated;

 drop policy if exists "council can manage council seats" on public.council;
create policy "council can manage council seats" on public.council
  for all to authenticated
  using (public.is_admin() or public.is_current_council_member())
  with check (public.is_admin() or public.is_current_council_member());

drop policy if exists "council can create council roles" on public.council_roles;
create policy "council can create council roles" on public.council_roles
  for insert to authenticated
  with check (public.is_admin() or public.is_current_council_member());
