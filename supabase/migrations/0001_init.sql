-- Family Photo Archive: first schema. Not yet run against a database.
-- Roles mirror lib/permissions.ts. Keep the two in step.
create type member_role as enum ('owner','admin','editor','contributor','viewer');
create type member_status as enum ('invited','active','paused');

create table families (id uuid primary key default gen_random_uuid(), name text not null, created_at timestamptz not null default now());
create table members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  user_id uuid references auth.users on delete set null,
  email text not null, display_name text not null, branch text,
  role member_role not null default 'viewer', status member_status not null default 'invited',
  created_at timestamptz not null default now(), unique (family_id, email));
create table people (
  id uuid primary key default gen_random_uuid(), family_id uuid not null references families on delete cascade,
  member_id uuid references members on delete set null, full_name text not null,
  born text, died text, birthplace text, lives_in text, story text);
create table relationships (
  id uuid primary key default gen_random_uuid(), family_id uuid not null references families on delete cascade,
  person_id uuid not null references people on delete cascade, relative_id uuid not null references people on delete cascade,
  kind text not null check (kind in ('parent','partner')), since text, unique (person_id, relative_id, kind));
create table folders (
  id uuid primary key default gen_random_uuid(), family_id uuid not null references families on delete cascade,
  parent_id uuid references folders on delete cascade, name text not null, created_by uuid references members);
create table photos (
  id uuid primary key default gen_random_uuid(), family_id uuid not null references families on delete cascade,
  folder_id uuid references folders on delete set null, uploaded_by uuid references members on delete set null,
  storage_path text not null, restored_path text, title text, story text, taken_text text, taken_year int, place text,
  bytes bigint, needs_review boolean not null default true, created_at timestamptz not null default now());
create table photo_people (
  photo_id uuid references photos on delete cascade, person_id uuid references people on delete cascade,
  x real, y real, w real, h real, label text, primary key (photo_id, person_id));
create table albums (
  id uuid primary key default gen_random_uuid(), family_id uuid not null references families on delete cascade,
  title text not null, story text, cover_photo_id uuid references photos on delete set null, created_by uuid references members);
create table album_photos (album_id uuid references albums on delete cascade, photo_id uuid references photos on delete cascade, position int not null default 0, primary key (album_id, photo_id));
create table comments (
  id uuid primary key default gen_random_uuid(), family_id uuid not null references families on delete cascade,
  photo_id uuid references photos on delete cascade, album_id uuid references albums on delete cascade,
  author_id uuid references members on delete set null, body text not null, created_at timestamptz not null default now());
create table slideshows (
  id uuid primary key default gen_random_uuid(), family_id uuid not null references families on delete cascade,
  title text not null, music_path text, show_captions boolean not null default true, loop boolean not null default false,
  created_by uuid references members);
create table slides (
  id uuid primary key default gen_random_uuid(), slideshow_id uuid not null references slideshows on delete cascade,
  photo_id uuid references photos on delete set null, position int not null, caption text,
  seconds int not null default 5, transition text not null default 'cut');
-- A guest is a share link, not an account. Serve link content from the server after checking the token; never from the browser.
create table share_links (
  id uuid primary key default gen_random_uuid(), family_id uuid not null references families on delete cascade,
  token text not null unique, album_id uuid references albums on delete cascade, slideshow_id uuid references slideshows on delete cascade,
  created_by uuid references members, expires_at timestamptz not null);
create table activity (
  id bigint generated always as identity primary key, family_id uuid not null references families on delete cascade,
  actor_id uuid references members on delete set null, verb text not null, detail jsonb not null default '{}', created_at timestamptz not null default now());

-- The signed-in person's role in a family, or null if they are not an active member.
create function my_role(f uuid) returns member_role language sql stable security definer set search_path = public as
$$ select role from members where family_id = f and user_id = auth.uid() and status = 'active' $$;
create function my_member(f uuid) returns uuid language sql stable security definer set search_path = public as
$$ select id from members where family_id = f and user_id = auth.uid() and status = 'active' $$;

alter table families enable row level security; alter table members enable row level security;
alter table people enable row level security; alter table relationships enable row level security;
alter table folders enable row level security; alter table photos enable row level security;
alter table photo_people enable row level security; alter table albums enable row level security;
alter table album_photos enable row level security; alter table comments enable row level security;
alter table slideshows enable row level security; alter table slides enable row level security;
alter table share_links enable row level security; alter table activity enable row level security;

-- Everyone active in the family can read the family's content.
create policy read_family on families for select using (my_role(id) is not null);
create policy read_members on members for select using (my_role(family_id) is not null);
create policy read_people on people for select using (my_role(family_id) is not null);
create policy read_rel on relationships for select using (my_role(family_id) is not null);
create policy read_folders on folders for select using (my_role(family_id) is not null);
create policy read_photos on photos for select using (my_role(family_id) is not null);
create policy read_albums on albums for select using (my_role(family_id) is not null);
create policy read_comments on comments for select using (my_role(family_id) is not null);
create policy read_shows on slideshows for select using (my_role(family_id) is not null);
create policy read_tags on photo_people for select using (exists (select 1 from photos p where p.id = photo_id and my_role(p.family_id) is not null));
create policy read_album_photos on album_photos for select using (exists (select 1 from albums a where a.id = album_id and my_role(a.family_id) is not null));
create policy read_slides on slides for select using (exists (select 1 from slideshows s where s.id = slideshow_id and my_role(s.family_id) is not null));

-- Members: owner and admin manage; nobody creates or edits an owner except the owner.
create policy manage_members on members for all
  using (my_role(family_id) in ('owner','admin') and (role <> 'owner' or my_role(family_id) = 'owner'))
  with check (my_role(family_id) in ('owner','admin') and (role <> 'owner' or my_role(family_id) = 'owner'));
-- Photos: contributors and up upload; editors and up edit any; contributors edit their own; owner and admin delete any, editors their own.
create policy upload_photos on photos for insert with check (my_role(family_id) in ('owner','admin','editor','contributor') and uploaded_by = my_member(family_id));
create policy edit_photos on photos for update using (my_role(family_id) in ('owner','admin','editor') or (my_role(family_id) = 'contributor' and uploaded_by = my_member(family_id)));
create policy delete_photos on photos for delete using (my_role(family_id) in ('owner','admin') or (my_role(family_id) = 'editor' and uploaded_by = my_member(family_id)));
-- Folders and albums: editors and up; contributors only their own.
create policy write_folders on folders for all using (my_role(family_id) in ('owner','admin','editor') or (my_role(family_id) = 'contributor' and created_by = my_member(family_id))) with check (my_role(family_id) in ('owner','admin','editor','contributor'));
create policy write_albums on albums for all using (my_role(family_id) in ('owner','admin','editor') or (my_role(family_id) = 'contributor' and created_by = my_member(family_id))) with check (my_role(family_id) in ('owner','admin','editor','contributor'));
-- Family tree: editors and up.
create policy write_people on people for all using (my_role(family_id) in ('owner','admin','editor')) with check (my_role(family_id) in ('owner','admin','editor'));
create policy write_rel on relationships for all using (my_role(family_id) in ('owner','admin','editor')) with check (my_role(family_id) in ('owner','admin','editor'));
-- Comments: every active member; people remove their own, owner and admin remove any.
create policy write_comments on comments for insert with check (my_role(family_id) is not null and author_id = my_member(family_id));
create policy delete_comments on comments for delete using (author_id = my_member(family_id) or my_role(family_id) in ('owner','admin'));
-- Slideshows: contributors and up. Share links: editors and up.
create policy write_shows on slideshows for all using (my_role(family_id) in ('owner','admin','editor','contributor')) with check (my_role(family_id) in ('owner','admin','editor','contributor'));
create policy links on share_links for all using (my_role(family_id) in ('owner','admin','editor')) with check (my_role(family_id) in ('owner','admin','editor'));
-- Activity log: owner and admin read.
create policy read_activity on activity for select using (my_role(family_id) in ('owner','admin'));
