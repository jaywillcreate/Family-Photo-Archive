-- Profiles: the details a relative keeps about themselves, and who may add, change and remove a profile.
-- Not yet run against a database. Mirrors canEditProfile / canRemoveProfile in lib/permissions.ts.
alter table members
  add column tone text, add column lives_in text, add column born int check (born between 1850 and 2200),
  add column bio text check (char_length(bio) <= 600), add column avatar text,
  alter column email drop not null;
-- The "(family_id, email)" uniqueness from 0001 still holds for profiles that have an email.

-- A person edits their own profile. The check keeps the role as it was: a role is only ever changed by a manager (manage_members).
create policy edit_own_profile on members for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and role = my_role(family_id));
-- A person may remove their own profile, unless they are an owner (an owner hands the archive on first).
create policy remove_own_profile on members for delete using (user_id = auth.uid() and role <> 'owner');

-- The archive always keeps one owner, whoever asks and however the row is changed.
create function keep_one_owner() returns trigger language plpgsql as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner')
     and exists (select 1 from families where id = old.family_id) -- deleting the whole family is allowed
     and not exists (select 1 from members where family_id = old.family_id and role = 'owner' and id <> old.id) then
    raise exception 'The archive must keep at least one owner';
  end if;
  return coalesce(new, old);
end $$;
create trigger members_keep_one_owner before update of role or delete on members for each row execute function keep_one_owner();

-- Profile changes reach everyone looking at the family's pages.
alter publication supabase_realtime add table members;
