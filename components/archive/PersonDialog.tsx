"use client";
import { useRef, useState } from "react";
import Icon from "@/components/Icon";
import { Modal, useUi } from "@/components/ui/Feedback";
import { TONES, initialsOf } from "@/lib/data/profile";
import { STORY_LIMIT, descendants, emptyPerson, personDraft, personFields, savePerson, validatePerson, type PersonDraft, type PersonErrors } from "@/lib/data/tree";
import type { Person } from "@/lib/data/types";
import { canEditProfile } from "@/lib/permissions";
import { useArchive } from "./ArchiveProvider";

/** How a new relative starts out: as someone's child, partner or parent, or unattached. */
export type PersonStart = { childOf?: Person; partnerOf?: Person; parentOf?: Person };
type Props = { person?: Person; start?: PersonStart; people: Person[]; onClose: () => void; onSaved?: (id: string) => void };

const newId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

/** Adds a relative to the tree (no `person`) or edits one. Refuses anything that would tangle the tree. */
export default function PersonDialog({ person, start = {}, people, onClose, onSaved }: Props) {
  const { store, me, members, can } = useArchive();
  const ui = useUi();
  const [draft, setDraft] = useState<PersonDraft>(() => person ? personDraft(person) : {
    ...emptyPerson,
    parentA: start.childOf?.id ?? "", parentB: start.childOf?.partnerIds[0] ?? "", partner: start.partnerOf?.id ?? "",
  });
  const [errors, setErrors] = useState<PersonErrors>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  const form = useRef<HTMLFormElement>(null);
  const set = (patch: Partial<PersonDraft>) => { setDraft((d) => ({ ...d, ...patch })); setErrors((e) => { const n = { ...e }; for (const k of Object.keys(patch)) delete n[k as keyof PersonDraft]; return n; }); };

  const below = person ? descendants(people, person.id) : new Set<string>();
  // Adding a parent for someone: that child and everyone below them cannot be this person's parent or partner.
  if (start.parentOf) { below.add(start.parentOf.id); for (const id of descendants(people, start.parentOf.id)) below.add(id); }
  const extraPartners = draft.otherPartners.split(",").filter(Boolean).map((id) => people.find((p) => p.id === id)?.name).filter(Boolean);
  const others = people.filter((p) => p.id !== person?.id).sort((a, b) => a.name.localeCompare(b.name));
  const mayBeParent = others.filter((p) => !below.has(p.id));
  const linked = new Set(people.filter((p) => p.id !== person?.id && p.memberId).map((p) => p.memberId));

  async function save(e: React.FormEvent) {
    e.preventDefault(); if (busy) return;
    if (!can("tree.edit")) { setFailure("Your role cannot change the family tree."); return; }
    const found = validatePerson(draft, people, person?.id, undefined, start.parentOf?.id);
    setErrors(found); setFailure(undefined);
    const firstBad = Object.keys(found)[0];
    if (firstBad) { (form.current?.querySelector(`[name="${firstBad}"]`) as HTMLElement | null)?.focus(); return; }
    setBusy(true);
    try {
      const fields = personFields(draft), id = person?.id ?? newId();
      await store.putPeople(savePerson(people, id, fields, start.parentOf?.id));
      // Photos name people by name, so a new name follows them onto the photos they are in.
      if (person && fields.name !== person.name) {
        await store.renameInPhotos(person.name, fields.name);
      }
      // A relative linked to a profile is the same person: keep the profile's name, year and place in step when this role may edit it.
      const profile = fields.memberId ? members.find((m) => m.id === fields.memberId) : undefined;
      if (profile && canEditProfile(me, profile) && (profile.name !== fields.name || (fields.born && profile.born !== fields.born) || (fields.livesIn && profile.livesIn !== fields.livesIn))) {
        await store.updateMember(profile.id, { name: fields.name, ...(fields.born ? { born: fields.born } : {}), ...(fields.livesIn ? { livesIn: fields.livesIn } : {}) });
      }
      await store.log(me.id, person ? "updated the family tree entry for" : "added to the family tree:", fields.name);
      ui.toast(person ? "Relative saved" : `${fields.name} was added to the tree`);
      onSaved?.(id); onClose();
    } catch (err) {
      setFailure((err as Error)?.message || "The relative was not saved. Try again.");
    } finally { setBusy(false); }
  }

  const linkedProfile = person?.memberId ? members.find((m) => m.id === person.memberId) : undefined;
  const nameLocked = !!linkedProfile && !canEditProfile(me, linkedProfile);
  const initials = draft.name.trim() ? initialsOf(draft.name) : "?";
  const error = (key: keyof PersonDraft) => errors[key] ? <span id={`rf-${key}-err`} className="fpa-hint fpa-hint--error"><Icon name="alert" className="fpa-icon--sm" />{errors[key]}</span> : null;
  const input = (key: keyof PersonDraft, label: string, extra?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div className="fpa-field">
      <label htmlFor={"rf-" + key}>{label}{extra?.required ? <span className="fpa-required" aria-hidden="true"> *</span> : null}</label>
      <input id={"rf-" + key} name={key} className="fpa-input" value={draft[key]} onChange={(e) => set({ [key]: e.target.value })} aria-invalid={errors[key] ? true : undefined} aria-describedby={errors[key] ? `rf-${key}-err` : undefined} {...extra} />
      {error(key)}
    </div>
  );
  const choose = (key: "parentA" | "parentB" | "partner", label: string, options: Person[], none: string) => (
    <div className="fpa-field">
      <label htmlFor={"rf-" + key}>{label}</label>
      <select id={"rf-" + key} name={key} className="fpa-select" value={draft[key]} onChange={(e) => set({ [key]: e.target.value })} aria-invalid={errors[key] ? true : undefined} aria-describedby={errors[key] ? `rf-${key}-err` : undefined}>
        <option value="">{none}</option>
        {options.map((p) => <option key={p.id} value={p.id}>{p.name}{p.born ? `, b. ${p.born}` : ""}</option>)}
      </select>
      {error(key)}
    </div>
  );
  const title = person ? `Edit ${person.name}` : start.childOf ? `Add a child of ${start.childOf.name.split(/\s+/)[0]}` : start.partnerOf ? `Add ${start.partnerOf.name.split(/\s+/)[0]}'s partner` : start.parentOf ? `Add a parent of ${start.parentOf.name.split(/\s+/)[0]}` : "Add a relative";

  return (
    <Modal title={title} onClose={onClose} busy={busy} footer={<>
      <button type="button" className="fpa-btn" onClick={onClose} disabled={busy}>Cancel</button>
      <button type="submit" form="fpa-person-form" className="fpa-btn fpa-btn--ink" aria-busy={busy} disabled={busy}><Icon name={person ? "check" : "person-add"} />{busy ? "Saving" : person ? "Save changes" : "Add to the tree"}</button>
    </>}>
      <form id="fpa-person-form" ref={form} className="fpa-dialog__body fpa-form" onSubmit={save} noValidate>
        {failure ? <div className="fpa-alert" data-tone="danger" role="alert" style={{ maxWidth: "none" }}><Icon name="alert" /><div><b>The relative was not saved</b>{failure}</div></div> : null}
        {start.parentOf ? <div className="fpa-alert" data-tone="info" style={{ maxWidth: "none" }}><Icon name="info" /><div>They will be added as a parent of {start.parentOf.name}.</div></div> : null}
        {input("name", "Full name", { required: true, maxLength: 80, autoFocus: !nameLocked, readOnly: nameLocked })}
        {nameLocked ? <span className="fpa-hint" style={{ marginTop: "calc(var(--space-3) * -1)" }}>The name comes from {linkedProfile!.name.split(/\s+/)[0]}&apos;s profile. They, an Owner or an Admin can change it there.</span> : null}
        <div className="fpa-form__pair">
          {input("born", "Year of birth", { inputMode: "numeric", maxLength: 4, placeholder: "1931" })}
          {input("died", "Year of death", { inputMode: "numeric", maxLength: 4, placeholder: "Leave empty if living" })}
        </div>
        <div className="fpa-form__pair">
          {input("birthplace", "Born in", { maxLength: 80, placeholder: "Port Mourant, Berbice" })}
          {input("livesIn", draft.died.trim() ? "Lived in" : "Lives in", { maxLength: 80 })}
        </div>
        <div className="fpa-form__pair">
          {choose("parentA", "Parent", mayBeParent, "Not entered")}
          {choose("parentB", "Second parent", mayBeParent, "Not entered")}
        </div>
        <div className="fpa-form__pair">
          <div>{choose("partner", "Partner", others.filter((p) => !below.has(p.id) && !draft.otherPartners.split(",").includes(p.id)), "None entered")}
            {extraPartners.length ? <span className="fpa-hint" style={{ display: "block", marginTop: "var(--space-1)" }}>Also recorded as a partner of {extraPartners.join(" and ")}. That stays as it is.</span> : null}</div>
          <div className="fpa-field">
            <label htmlFor="rf-memberId">Their profile</label>
            <select id="rf-memberId" name="memberId" className="fpa-select" value={draft.memberId} onChange={(e) => set({ memberId: e.target.value })} aria-invalid={errors.memberId ? true : undefined} aria-describedby="rf-memberId-hint">
              <option value="">No profile</option>
              {members.filter((m) => !linked.has(m.id)).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            {error("memberId") ?? <span id="rf-memberId-hint" className="fpa-hint">Links the relative to a family member who uses the archive.</span>}
          </div>
        </div>
        <div className="fpa-field">
          <label htmlFor="rf-story">Their story</label>
          <textarea id="rf-story" name="story" className="fpa-input" rows={4} value={draft.story} onChange={(e) => set({ story: e.target.value })} aria-invalid={errors.story ? true : undefined} aria-describedby="rf-story-hint" placeholder="Who they were, where they worked, what everyone remembers" />
          <span id="rf-story-hint" className={"fpa-hint" + (errors.story ? " fpa-hint--error" : "")}>{errors.story ? <><Icon name="alert" className="fpa-icon--sm" />{errors.story}</> : `${draft.story.trim().length} of ${STORY_LIMIT} characters`}</span>
        </div>
        <fieldset className="fpa-swatches">
          <legend>Colour</legend>
          {TONES.map((t) => (
            <label key={t.id} className="fpa-swatch" title={t.label}>
              <input type="radio" name="tone" value={t.id} checked={draft.tone === t.id} onChange={() => set({ tone: t.id })} aria-label={t.label} />
              <span className="fpa-avatar" data-tone={t.id || undefined}>{initials}</span>
            </label>
          ))}
        </fieldset>
      </form>
    </Modal>
  );
}
