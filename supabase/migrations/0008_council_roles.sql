-- Persist custom council roles and allow council members to assign them.

create table if not exists public.council_roles (
  id         text primary key,
  label      text not null unique check (char_length(trim(label)) between 2 and 40),
  created_by text references public.users (id) on delete set null,
  created_at timestamptz not null default now()
);

insert into public.council_roles (id, label)
values
  ('president', 'President'),
  ('vice-president', 'Vice President'),
  ('member', 'Member')
on conflict (id) do nothing;

drop index if exists public.council_one_president_idx;
drop index if exists public.council_one_vp_idx;

alter table public.council
  alter column role drop default;
alter table public.council
  alter column role type text using role::text;
alter table public.council
  alter column role set default 'member';

alter table public.council
  drop constraint if exists council_role_fkey;
alter table public.council
  add constraint council_role_fkey foreign key (role) references public.council_roles (id);

create unique index if not exists council_one_president_idx
  on public.council (role) where role = 'president';
create unique index if not exists council_one_vp_idx
  on public.council (role) where role = 'vice-president';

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

alter table public.council_roles enable row level security;
grant select, insert on public.council_roles to authenticated;

create policy "authenticated users can read council roles" on public.council_roles
  for select to authenticated using (auth.uid() is not null);
create policy "council can create council roles" on public.council_roles
  for insert to authenticated with check (
    public.is_admin()
    or public.is_current_council_member()
  );

drop policy if exists "admins manage council" on public.council;
create policy "council can manage council seats" on public.council
  for all to authenticated using (
    public.is_admin()
    or public.is_current_council_member()
  ) with check (
    public.is_admin()
    or public.is_current_council_member()
  );

-- Keep custom roles live for other open clients.
do $$ begin
  alter publication supabase_realtime add table public.council_roles;
exception when duplicate_object then null;
end $$;
