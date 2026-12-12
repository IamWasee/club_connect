-- Close the media bucket.
--
-- 0012 created `clubconnect-media` with `public = true`, and the app stored the
-- resulting public URL in `users.pfp_url` and `posts.image_url`. That makes
-- every student photograph and every posted image readable by anyone who has
-- the URL, with no session and no school membership — the object path was the
-- only thing standing between a child's face and the open internet.
--
-- The bucket is now private. Reads go through a SELECT policy for signed-in
-- users, and the client asks for a short-lived signed URL at render time
-- (`signMediaUrls` in src/lib/db.ts). Rows written before this migration hold a
-- full public URL rather than an object path; the client detects those and
-- rewrites them to a path, so nothing has to be backfilled by hand.

update storage.buckets set public = false where id = 'clubconnect-media';

-- Anyone signed in may read; who may WRITE is unchanged from 0012 (your own
-- folder only, under avatars/ or posts/).
drop policy if exists "signed-in users can read media" on storage.objects;
create policy "signed-in users can read media"
on storage.objects for select to authenticated
using (bucket_id = 'clubconnect-media');
