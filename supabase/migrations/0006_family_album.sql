-- The Family Album from Google Drive, and "That's me". Not yet run against a database.
-- A linked photo is a row that points at the Drive folder (external_src) instead of a stored file.
alter table photos add column external_src text;
alter table albums add column source text check (source in ('drive'));
-- At most one album per family is kept in step with the Drive folder.
create unique index albums_one_drive on albums (family_id) where source = 'drive';

-- Any active member, whatever their role, may add or remove their own name on a photo.
-- The name used is the caller's profile name, never one sent by the browser.
create function tag_me(photo uuid, tagged boolean) returns void
language plpgsql security definer set search_path = public as $$
declare fam uuid; who text;
begin
  select family_id into fam from photos where id = photo;
  if fam is null or my_role(fam) is null then raise exception 'Not a member of this family'; end if;
  select display_name into who from members where id = my_member(fam);
  if tagged then
    update photos set people = array_append(people, who) where id = photo and not (who = any(people));
  else
    update photos set people = array_remove(people, who) where id = photo;
  end if;
end $$;
revoke all on function tag_me(uuid, boolean) from public;
grant execute on function tag_me(uuid, boolean) to authenticated;
