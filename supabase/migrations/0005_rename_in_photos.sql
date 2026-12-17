-- Renaming a person on the photos that name them. Not yet run against a database.
-- Photos record who is in them by name (photos.people). When a profile or a relative is renamed, the name on
-- those photos has to follow, including for a Viewer or Contributor, who may not otherwise edit other people's photos.
-- The function runs with the definer's rights but only does this one narrow thing, and only for:
--   an Owner, Admin or Editor (who may edit any photo and the tree), or
--   the member whose own profile now carries `new_name` (it is called straight after they rename themselves).
create function rename_in_photos(family uuid, old_name text, new_name text) returns integer
language plpgsql security definer set search_path = public as $$
declare changed integer;
begin
  if coalesce(btrim(new_name), '') = '' or old_name = new_name then return 0; end if;
  if my_role(family) is null then raise exception 'Not a member of this family'; end if;
  if my_role(family) not in ('owner','admin','editor')
     and not exists (select 1 from members where id = my_member(family) and display_name = new_name) then
    raise exception 'Only the renamed person or an editor can carry a new name onto photos';
  end if;
  -- A member renaming themselves may only move a name nobody else still uses as their profile name.
  if my_role(family) not in ('owner','admin','editor')
     and exists (select 1 from members where family_id = family and display_name = old_name) then
    raise exception 'That name belongs to another profile';
  end if;
  update photos set people = (select array_agg(distinct case when n = old_name then new_name else n end) from unnest(people) as n)
   where family_id = family and old_name = any(people);
  get diagnostics changed = row_count;
  return changed;
end $$;
revoke all on function rename_in_photos(uuid, text, text) from public;
grant execute on function rename_in_photos(uuid, text, text) to authenticated;
