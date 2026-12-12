-- Clubs: creation and deletion belong to school admins, artwork to the club.
--
-- Supersedes the creation half of 0019. That migration widened "create a club"
-- to the `council` account role to match the button the UI was already showing;
-- the decision has since gone the other way — creating and deleting a club is
-- an administrative act, so both are school-admin only and the UI is narrowed
-- to match (src/app/clubs/page.tsx).
--
-- 0019's OTHER fix stays: a club's own president and vice president can edit
-- their club's description, colour and artwork. That one was a genuine bug —
-- the About tab offered them controls the database refused.

-- ------------------------------------------------------------- creation ---
-- `is_admin()` is admin + school_admin. A full admin can already do anything,
-- so this reads as "school admins and above".
drop policy if exists "admins and council create clubs" on public.clubs;
create policy "admins create clubs" on public.clubs
  for insert to authenticated
  with check (public.is_admin());

drop function if exists public.can_create_clubs();

-- club_members no longer needs the council-role escape hatch 0019 added: the
-- only people who can create a club are admins, who were always allowed.
drop policy if exists "officers invite members" on public.club_members;
create policy "officers invite members" on public.club_members
  for insert to authenticated
  with check (
    public.is_admin()
    or public.is_council_officer()
    or public.is_club_officer(club_id)
  );

-- ------------------------------------------------------------- artwork ----
-- Two pictures, both optional. `banner_url` already existed and was unused
-- since the banner was removed; it now holds the full-page background. The
-- logo is new, and replaces the generated monogram wherever a club appears.
alter table public.clubs
  add column if not exists logo_url text;

-- --------------------------------------------------------------- media ----
-- 0012 only allowed uploads under avatars/ and posts/, each inside a folder
-- named for the uploader. A club's artwork belongs to the club rather than to
-- whoever happened to upload it, so clubs/<club id>/… is its own shape and is
-- writable by anyone who may edit that club.
drop policy if exists "authenticated users can upload media" on storage.objects;
create policy "authenticated users can upload media"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'clubconnect-media'
  and (
    (
      (storage.foldername(name))[1] in ('avatars', 'posts')
      and (storage.foldername(name))[2] = (select auth.uid()::text)
    )
    or (
      (storage.foldername(name))[1] = 'clubs'
      and (
        public.is_admin()
        or public.is_club_officer((storage.foldername(name))[2])
      )
    )
  )
);

drop policy if exists "authenticated users can update their media" on storage.objects;
create policy "authenticated users can update their media"
on storage.objects for update to authenticated
using (
  bucket_id = 'clubconnect-media'
  and (
    (storage.foldername(name))[2] = (select auth.uid()::text)
    or ((storage.foldername(name))[1] = 'clubs'
        and (public.is_admin() or public.is_club_officer((storage.foldername(name))[2])))
  )
) with check (
  bucket_id = 'clubconnect-media'
  and (
    (storage.foldername(name))[2] = (select auth.uid()::text)
    or ((storage.foldername(name))[1] = 'clubs'
        and (public.is_admin() or public.is_club_officer((storage.foldername(name))[2])))
  )
);

drop policy if exists "authenticated users can delete their media" on storage.objects;
create policy "authenticated users can delete their media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'clubconnect-media'
  and (
    (storage.foldername(name))[2] = (select auth.uid()::text)
    or ((storage.foldername(name))[1] = 'clubs'
        and (public.is_admin() or public.is_club_officer((storage.foldername(name))[2])))
  )
);
