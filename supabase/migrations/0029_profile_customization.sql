-- More ways to make a profile your own: pronouns, a colour for your card, and
-- up to five interests. All public (shown on the card), all self-editable,
-- all capped so nobody can stuff a novel into them.

alter table public.users
  add column if not exists pronouns text,
  add column if not exists card_color text,
  add column if not exists interests text[] not null default '{}';

alter table public.users
  add constraint users_pronouns_len check (pronouns is null or char_length(trim(pronouns)) between 1 and 20),
  add constraint users_card_color_known check (
    card_color is null
    or card_color in ('amber', 'coral', 'rose', 'violet', 'sky', 'teal', 'lime', 'slate')
  ),
  add constraint users_interests_shape check (
    cardinality(interests) <= 5
    and array_position(interests, null) is null
    and char_length(array_to_string(interests, '')) <= 5 * 24
  );

-- Each interest is at most 24 characters. A CHECK cannot loop, so a small
-- immutable helper does it.
create or replace function public.interests_ok(list text[])
returns boolean
language sql
immutable
set search_path = public
as $$
  select coalesce(bool_and(char_length(trim(x)) between 1 and 24), true) from unnest(list) as x
$$;
revoke execute on function public.interests_ok(text[]) from public, anon;
grant execute on function public.interests_ok(text[]) to authenticated, service_role;
alter table public.users add constraint users_interests_each check (public.interests_ok(interests));

-- Column grants: 0026 made users readable and writable column by column.
grant select (pronouns, card_color, interests) on public.users to authenticated;
grant update (pronouns, card_color, interests) on public.users to authenticated;
