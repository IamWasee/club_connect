-- School Admin has operational admin permissions, but only the full Admin
-- role may change user roles. Run after 0006_school_admin.sql has committed.

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select coalesce(public.current_app_role() in ('admin', 'school_admin'), false) $$;

create or replace function public.is_full_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select coalesce(public.current_app_role() = 'admin', false) $$;

drop policy if exists "users can update themselves" on public.users;
create policy "users can update themselves" on public.users
  for update to authenticated
  using (auth_id = auth.uid() or public.is_full_admin())
  with check (
    public.is_full_admin()
    or (auth_id = auth.uid() and role = public.current_app_role())
  );

drop policy if exists "users can delete themselves" on public.users;
create policy "users can delete themselves" on public.users
  for delete to authenticated using (auth_id = auth.uid() or public.is_admin());
