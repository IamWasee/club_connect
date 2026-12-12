-- An approved post could be rewritten afterwards.
--
-- Authors may update their own posts (that policy is what lets them fix a typo),
-- and guard_post_write only stopped a member changing `status` or `pinned`. So
-- a member could get something harmless approved, then edit the title, text,
-- picture or poll into anything at all, and it stayed published.
--
-- Now an edit to what a post says, made by someone who could not have published
-- it directly, sends it back to 'pending' for the president or VP to look at
-- again. Officers and admins still edit freely.

create or replace function public.guard_post_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    -- A member's submission is pending whatever the client asked for. Forcing
    -- the value rather than raising keeps an honest client working unchanged.
    if new.status <> 'pending' and not public.may_publish_in(new.club_id) then
      new.status := 'pending';
    end if;
    if new.pinned and not public.may_publish_in(new.club_id) then
      new.pinned := false;
    end if;
    return new;
  end if;

  if new.author_id is distinct from old.author_id then
    raise exception 'A post cannot change author';
  end if;
  if new.club_id is distinct from old.club_id then
    raise exception 'A post cannot move between clubs';
  end if;
  if new.status is distinct from old.status and not public.may_publish_in(old.club_id) then
    raise exception 'Only this club''s president or vice president can rule on a submission';
  end if;
  if new.pinned is distinct from old.pinned and not public.may_publish_in(old.club_id) then
    raise exception 'Only officers can pin a post';
  end if;

  if not public.may_publish_in(old.club_id)
     and (new.title is distinct from old.title
          or new.content is distinct from old.content
          or new.image_url is distinct from old.image_url
          or new.poll is distinct from old.poll
          or new.tags is distinct from old.tags) then
    new.status := 'pending';
    new.reviewed_by_id := null;
    new.reviewed_at := null;
    new.pinned := false;
  end if;

  return new;
end
$$;
