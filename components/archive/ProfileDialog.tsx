"use client";
import { useCallback, useRef, useState } from "react";
import Icon from "@/components/Icon";
import { Modal, useUi } from "@/components/ui/Feedback";
import { LIMITS, TONES, draftOf, emptyDraft, initialsOf, profileFields, validateProfile, type ProfileDraft, type ProfileErrors } from "@/lib/data/profile";
import type { Member } from "@/lib/data/types";
import { can, canEditProfile, canRemoveProfile, rolesToOffer, type Role } from "@/lib/permissions";
import { avatarDataUrl } from "@/lib/upload/prepare";
import { Avatar, useArchive } from "./ArchiveProvider";

const cap = (r: string) => r[0].toUpperCase() + r.slice(1);
const ROLE_NOTE: Record<Role, string> = {
  owner: "Everything, including storage and billing", admin: "Members, review and site settings", editor: "Edit any photo, album and the tree",
  contributor: "Upload, and edit their own", viewer: "Look, comment and download", guest: "Only what a share link shows",
};

/**
 * What the signed-in profile may do with profiles, in one place so every screen asks the same way.
 * With no sign-in yet (local mode) anyone may add a profile for themselves; it starts as a Viewer
 * unless the person adding it manages members and picks a role.
 */
export function useProfileRules() {
  const { store, me, members } = useArchive();
  const offered = rolesToOffer(me.role);
  return {
    mayAdd: offered.length > 0 || store.kind === "local",
    offered,
    mayEdit: (m: Member) => canEditProfile(me, m),
    mayRemove: (m: Member) => canRemoveProfile(me, m, members),
    /** Why a profile cannot be removed, for the cases worth explaining. */
    whyNotRemove: (m: Member) => (m.role === "owner" && members.filter((x) => x.role === "owner").length <= 1 ? "The archive needs at least one Owner. Make someone else an Owner first." : undefined),
  };
}

/** Removes a profile after asking. Returns true when it was removed. */
export function useRemoveProfile() {
  const { store, me, members, setMe } = useArchive();
  const ui = useUi();
  return useCallback(async (target: Member): Promise<boolean> => {
    if (!canRemoveProfile(me, target, members)) { ui.toast("Your role cannot remove this profile", "error"); return false; }
    const self = target.id === me.id;
    const ok = await ui.confirm({
      title: self ? "Remove your profile?" : `Remove ${target.name}?`, confirm: "Remove profile", danger: true,
      body: <>
        <p style={{ margin: 0 }}>{self ? "Your profile, picture and role will be removed from the archive." : `${target.name} will lose their profile and their access to the archive.`}</p>
        <p style={{ margin: 0 }}>Photos {self ? "you" : "they"} uploaded and comments {self ? "you" : "they"} wrote stay in the archive, shown as from a former member. This cannot be undone.</p>
      </>,
    });
    if (!ok) return false;
    const next = members.find((m) => m.id !== target.id);
    const done = await ui.run(async () => {
      await store.removeMember(target.id);
      // The relative stays in the family tree; only the link to the removed profile goes.
      const twin = (await store.listPeople()).find((x) => x.memberId === target.id);
      if (twin) await store.putPeople([{ ...twin, memberId: undefined }]);
      await store.log(me.id, self ? "removed their own profile," : "removed the profile of", target.name);
      return true;
    }, "The profile was not removed");
    if (!done) return false;
    if (self && next) setMe(next.id);
    ui.toast(self ? "Your profile was removed" : `${target.name}'s profile was removed`);
    return true;
  }, [store, me, members, setMe, ui]);
}

type Props = { member?: Member; onClose: () => void; onSaved?: (member: Member, added: boolean) => void };

/** Adds a profile (no `member`) or edits one. Checks the form before anything is saved and says what to fix. */
export default function ProfileDialog({ member, onClose, onSaved }: Props) {
  const { store, me, members } = useArchive();
  const ui = useUi();
  const { offered } = useProfileRules();
  const adding = !member;
  const [draft, setDraft] = useState<ProfileDraft>(member ? draftOf(member) : emptyDraft);
  const [role, setRole] = useState<Role>("viewer");
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  const form = useRef<HTMLFormElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<ProfileDraft>) => { setDraft((d) => ({ ...d, ...patch })); setErrors((e) => { const n = { ...e }; for (const k of Object.keys(patch)) delete n[k as keyof ProfileDraft]; return n; }); };

  async function pick(f: File | undefined) {
    if (!f) return;
    try { set({ avatar: await avatarDataUrl(f) }); } catch (e) { setErrors((x) => ({ ...x, avatar: (e as Error).message })); }
  }
  async function save(e: React.FormEvent) {
    e.preventDefault(); if (busy) return;
    const found = validateProfile(draft, members, member?.id);
    setErrors(found); setFailure(undefined);
    const firstBad = Object.keys(found)[0];
    if (firstBad) { (form.current?.querySelector(`[name="${firstBad}"]`) as HTMLElement | null)?.focus(); return; }
    if (member && !canEditProfile(me, member)) { setFailure("Your role cannot change this profile."); return; }
    setBusy(true);
    try {
      const fields = profileFields(draft);
      if (member) {
        await store.updateMember(member.id, fields);
        // People are named on photos by name, so a new name follows them onto every photo they are in.
        if (fields.name !== member.name) {
          for (const p of await store.listPhotos()) if (p.people.includes(member.name)) await store.updatePhoto(p.id, { people: p.people.map((n) => (n === member.name ? fields.name : n)) });
        }
        // The same person in the family tree shows the same name, year and place.
        const twin = (await store.listPeople()).find((x) => x.memberId === member.id);
        if (twin) await store.putPeople([{ ...twin, name: fields.name, born: fields.born ?? twin.born, livesIn: fields.livesIn ?? twin.livesIn, tone: fields.tone ?? twin.tone }]);
        await store.log(me.id, member.id === me.id ? "updated their profile" : "updated the profile of", member.id === me.id ? "" : fields.name);
        ui.toast("Profile saved");
        onSaved?.({ ...member, ...fields, initials: initialsOf(fields.name) }, false);
      } else {
        const given: Role = offered.includes(role) ? role : "viewer";
        const created = await store.addMember({ ...fields, role: given });
        // If the tree already has this person, by name, and nobody else claims them, link the two.
        const twin = (await store.listPeople()).find((x) => !x.memberId && x.name.trim().toLowerCase() === created.name.trim().toLowerCase());
        if (twin) await store.putPeople([{ ...twin, memberId: created.id }]);
        await store.log(me.id, "added a profile for", `${created.name} as ${cap(given)}`);
        ui.toast(`${created.name} was added as ${cap(given)}`);
        onSaved?.(created, true);
      }
      onClose();
    } catch (err) {
      setFailure((err as Error)?.message || "The profile was not saved. Try again.");
    } finally { setBusy(false); }
  }

  const preview = { name: draft.name || "New profile", initials: draft.name.trim() ? initialsOf(draft.name) : "?", tone: draft.tone, avatar: draft.avatar };
  const field = (key: keyof ProfileDraft, label: string, extra?: React.InputHTMLAttributes<HTMLInputElement>, hint?: string) => (
    <div className="fpa-field">
      <label htmlFor={"pf-" + key}>{label}{extra?.required ? <span className="fpa-required" aria-hidden="true"> *</span> : null}</label>
      <input id={"pf-" + key} name={key} className="fpa-input" value={draft[key]} onChange={(e) => set({ [key]: e.target.value })} aria-invalid={errors[key] ? true : undefined} aria-describedby={errors[key] ? `pf-${key}-err` : hint ? `pf-${key}-hint` : undefined} {...extra} />
      {errors[key] ? <span id={`pf-${key}-err`} className="fpa-hint fpa-hint--error"><Icon name="alert" className="fpa-icon--sm" />{errors[key]}</span> : hint ? <span id={`pf-${key}-hint`} className="fpa-hint">{hint}</span> : null}
    </div>
  );

  return (
    <Modal title={adding ? "Add a profile" : member.id === me.id ? "Edit your profile" : `Edit ${member.name}`} onClose={onClose} busy={busy}
      footer={<>
        <button type="button" className="fpa-btn" onClick={onClose} disabled={busy}>Cancel</button>
        <button type="submit" form="fpa-profile-form" className="fpa-btn fpa-btn--ink" aria-busy={busy} disabled={busy}><Icon name={adding ? "person-add" : "check"} />{busy ? "Saving" : adding ? "Add profile" : "Save changes"}</button>
      </>}>
      <form id="fpa-profile-form" ref={form} className="fpa-dialog__body fpa-form" onSubmit={save} noValidate>
        {failure ? <div className="fpa-alert" data-tone="danger" role="alert" style={{ maxWidth: "none" }}><Icon name="alert" /><div><b>The profile was not saved</b>{failure}</div></div> : null}
        <div className="fpa-picture">
          <Avatar member={preview} size="xl" />
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)", minWidth: 0 }}>
            <span className="fpa-label">Profile picture</span>
            <input ref={file} type="file" accept="image/*" className="fpa-sr" tabIndex={-1} aria-hidden="true" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
            <div className="fpa-row" style={{ gap: "var(--space-2)" }}>
              <button type="button" name="avatar" className="fpa-btn fpa-btn--sm" onClick={() => file.current?.click()}><Icon name="photo" className="fpa-icon--sm" />{draft.avatar ? "Change picture" : "Choose a picture"}</button>
              {draft.avatar ? <button type="button" className="fpa-btn fpa-btn--sm fpa-btn--ghost" onClick={() => set({ avatar: "" })}><Icon name="trash" className="fpa-icon--sm" />Remove</button> : null}
            </div>
            {errors.avatar ? <span className="fpa-hint fpa-hint--error" role="alert"><Icon name="alert" className="fpa-icon--sm" />{errors.avatar}</span> : <span className="fpa-hint">Optional. It is cropped to a square. Initials show without one.</span>}
          </div>
        </div>
        {field("name", "Name", { required: true, autoComplete: "name", maxLength: LIMITS.name, autoFocus: true })}
        <div className="fpa-form__pair">
          {field("branch", "Family branch", { maxLength: LIMITS.branch, placeholder: "Khan, Toronto" })}
          {field("livesIn", "Lives in", { maxLength: LIMITS.livesIn, autoComplete: "address-level2" })}
        </div>
        <div className="fpa-form__pair">
          {field("email", "Email", { type: "email", autoComplete: "email", maxLength: LIMITS.email, inputMode: "email" }, "Optional. Only family members see it.")}
          {field("born", "Year of birth", { inputMode: "numeric", maxLength: 4, placeholder: "1962" }, "Optional.")}
        </div>
        <div className="fpa-field">
          <label htmlFor="pf-bio">About</label>
          <textarea id="pf-bio" name="bio" className="fpa-input" rows={4} value={draft.bio} onChange={(e) => set({ bio: e.target.value })} aria-invalid={errors.bio ? true : undefined} aria-describedby="pf-bio-hint" placeholder="Where you fit in the family, and what you remember" />
          <span id="pf-bio-hint" className={"fpa-hint" + (errors.bio ? " fpa-hint--error" : "")}>{errors.bio ? <><Icon name="alert" className="fpa-icon--sm" />{errors.bio}</> : `${draft.bio.trim().length} of ${LIMITS.bio} characters`}</span>
        </div>
        <fieldset className="fpa-swatches">
          <legend>Colour</legend>
          {TONES.map((t) => (
            <label key={t.id} className="fpa-swatch" title={t.label}>
              <input type="radio" name="tone" value={t.id} checked={draft.tone === t.id} onChange={() => set({ tone: t.id })} aria-label={t.label} />
              <span className="fpa-avatar" data-tone={t.id || undefined}>{preview.initials}</span>
            </label>
          ))}
        </fieldset>
        {adding ? (
          offered.length > 0 ? (
            <div className="fpa-field">
              <label htmlFor="pf-role">Role</label>
              <select id="pf-role" className="fpa-select" value={role} onChange={(e) => setRole(e.target.value as Role)} aria-describedby="pf-role-hint">
                {offered.map((r) => <option key={r} value={r}>{cap(r)}</option>)}
              </select>
              <span id="pf-role-hint" className="fpa-hint">{ROLE_NOTE[role]}. You can change it later on Members and roles.</span>
            </div>
          ) : (
            <div className="fpa-alert" data-tone="info" style={{ maxWidth: "none" }}><Icon name="info" /><div><b>New profiles start as Viewer</b>A Viewer can look, comment and download. An Owner or Admin can give the profile a different role.</div></div>
          )
        ) : member.id !== me.id && can(me.role, "members.manage") ? <span className="fpa-hint">The role is changed on Members and roles, not here.</span> : null}
      </form>
    </Modal>
  );
}
