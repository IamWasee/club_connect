-- Store media in Supabase Storage instead of Postgres text columns.

insert into storage.buckets (id, name, public)
values ('clubconnect-media', 'clubconnect-media', true)
on conflict (id) do update set public = excluded.public;

create policy "authenticated users can upload media"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'clubconnect-media'
  and (storage.foldername(name))[1] in ('avatars', 'posts')
  and (storage.foldername(name))[2] = (select auth.uid()::text)
);

create policy "authenticated users can update their media"
on storage.objects for update to authenticated
using (
  bucket_id = 'clubconnect-media'
  and (storage.foldername(name))[2] = (select auth.uid()::text)
) with check (
  bucket_id = 'clubconnect-media'
  and (storage.foldername(name))[2] = (select auth.uid()::text)
);

create policy "authenticated users can delete their media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'clubconnect-media'
  and (storage.foldername(name))[2] = (select auth.uid()::text)
);
