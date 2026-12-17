-- The family tree as editable data, and a larger limit for a single upload. Not yet run against a database.

-- Uploads: 5 GB a file (was 2 GB). Keep in step with MAX_BYTES in lib/upload/prepare.ts.
-- The project's own "Upload file size limit" (Storage settings) must be at least this high too; a plan's cap always wins.
update storage.buckets set file_size_limit = 5368709120 where id = 'photos';

-- Relatives: a colour for their initials. Years stay as text in 0001; the site writes four-digit years.
alter table people add column tone text;
-- A profile links to one relative only.
create unique index people_one_member on people (member_id) where member_id is not null;
-- A relationship row reads "person_id has relative_id as their parent" (or partner). Nobody is their own relative, and nobody has three parents.
alter table relationships add constraint relationships_not_self check (person_id <> relative_id);
create function at_most_two_parents() returns trigger language plpgsql as $$
begin
  if new.kind = 'parent' and (select count(*) from relationships where person_id = new.person_id and kind = 'parent') >= 2 then
    raise exception 'A person can have at most two parents in the tree';
  end if;
  return new;
end $$;
create trigger relationships_two_parents before insert on relationships for each row execute function at_most_two_parents();
create index relationships_person on relationships (person_id);

-- Tree changes reach everyone looking at the family's pages. Editing rights (write_people, write_rel) are in 0001.
alter publication supabase_realtime add table people, relationships;

-- Albums: editors and up change which photos are in any album; contributors only in albums they made. (0001 gave album_photos a read rule only.)
create policy write_album_photos on album_photos for all
  using (exists (select 1 from albums a where a.id = album_id and (my_role(a.family_id) in ('owner','admin','editor') or (my_role(a.family_id) = 'contributor' and a.created_by = my_member(a.family_id)))))
  with check (exists (select 1 from albums a where a.id = album_id and (my_role(a.family_id) in ('owner','admin','editor') or (my_role(a.family_id) = 'contributor' and a.created_by = my_member(a.family_id)))));
alter publication supabase_realtime add table albums, album_photos;
