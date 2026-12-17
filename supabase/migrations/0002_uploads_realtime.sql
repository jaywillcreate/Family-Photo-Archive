-- Uploads, thumbnails, duplicates and live updates. Not yet run against a database.
alter table photos
  add column content_hash text, add column thumb_path text, add column width int, add column height int,
  add column folder_name text, add column favourite_by uuid[] not null default '{}', add column people text[] not null default '{}';
-- One copy of each file per family: the upload queue checks this fingerprint before sending.
create unique index photos_family_hash on photos (family_id, content_hash) where content_hash is not null;
create index photos_family_created on photos (family_id, created_at desc);
create index comments_photo on comments (photo_id, created_at);

-- Private bucket. Paths are <family id>/<fingerprint>/original and /thumb.webp.
insert into storage.buckets (id, name, public, file_size_limit) values ('photos', 'photos', false, 2147483648) on conflict (id) do nothing;
create policy photos_read on storage.objects for select using (bucket_id = 'photos' and my_role(((storage.foldername(name))[1])::uuid) is not null);
create policy photos_write on storage.objects for insert with check (bucket_id = 'photos' and my_role(((storage.foldername(name))[1])::uuid) in ('owner','admin','editor','contributor'));
create policy photos_remove on storage.objects for delete using (bucket_id = 'photos' and my_role(((storage.foldername(name))[1])::uuid) in ('owner','admin','editor'));

-- Any active member may write to the log about their own actions.
create policy write_activity on activity for insert with check (actor_id = my_member(family_id));
-- Send changes to everyone looking at the family's pages.
alter publication supabase_realtime add table photos, comments, activity;
