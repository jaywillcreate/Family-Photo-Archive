"use client";
import Link from "next/link";
import { useState } from "react";
import Icon from "@/components/Icon";
import { useUi } from "@/components/ui/Feedback";
import type { Member } from "@/lib/data/types";
import { CAPABILITIES, ROLES, canAssignRole, grant, type Capability, type Role } from "@/lib/permissions";
import { Avatar, useArchive } from "./ArchiveProvider";
import ProfileDialog, { useProfileRules, useRemoveProfile } from "./ProfileDialog";

const ROLE_ICON: Record<Role, string> = { owner: "crown", admin: "shield", editor: "edit", contributor: "upload", viewer: "eye", guest: "link" };
const CARD: Record<Role, { bg: string; fg: string; pat: string; note: string }> = {
  owner: { bg: "sun", fg: "on-sun", pat: "fpa-pat--louvre fpa-pat--on-color", note: "Everything, including storage and billing" },
  admin: { bg: "hibiscus", fg: "on-hibiscus", pat: "fpa-pat--weave fpa-pat--on-color", note: "Members, review and site settings" },
  editor: { bg: "forest", fg: "on-forest", pat: "fpa-pat--lily fpa-pat--on-color", note: "Edit any photo, album and the tree" },
  contributor: { bg: "ember", fg: "on-ember", pat: "fpa-pat--waters fpa-pat--on-color", note: "Upload, and edit their own" },
  viewer: { bg: "mint", fg: "on-mint", pat: "fpa-pat--louvre fpa-pat--on-color", note: "Look, comment and download" },
  guest: { bg: "stage", fg: "on-stage", pat: "fpa-pat--weave fpa-pat--on-dark", note: "Only what a share link shows" },
};
const cap = (r: string) => r[0].toUpperCase() + r.slice(1);
const RoleBadge = ({ role }: { role: Role }) => <span className="fpa-badge" data-role={role}><Icon name={ROLE_ICON[role]} className="fpa-icon--sm" />{cap(role)}</span>;

export default function MembersView() {
  const { store, me, members } = useArchive();
  const ui = useUi();
  const rules = useProfileRules();
  const remove = useRemoveProfile();
  const [dialog, setDialog] = useState<{ member?: Member } | null>(null);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = q ? members.filter((m) => [m.name, m.branch, m.livesIn, m.role, m.email].join(" ").toLowerCase().includes(q)) : members;
  const groups = [...new Set(Object.values(CAPABILITIES).map((c) => c.group))];
  const assignable = ROLES.filter((r) => r !== "guest" && canAssignRole(me.role, r));

  async function change(id: string, name: string, role: Role) {
    // Checked again here, at the moment of the change: the list on screen may be a moment old.
    if (!canAssignRole(me.role, role)) return ui.toast("Your role cannot give that role", "error");
    const ok = await ui.run(async () => { await store.setRole(id, role); await store.log(me.id, "changed the role of", `${name} to ${cap(role)}`); return true; }, "The role was not changed");
    if (ok) ui.toast(`${name} is now ${role === "owner" || role === "admin" || role === "editor" ? "an" : "a"} ${cap(role)}`);
  }
  return (
    <>
      <section className="fpa-pat fpa-pat--lily fpa-pat--on-color" style={{ backgroundColor: "var(--mint)", color: "var(--on-mint)", display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "var(--space-5) var(--space-6)", padding: "var(--space-6) var(--gutter)" }}>
        <div style={{ flex: "999 1 420px", minWidth: 0 }}>
          <div className="fpa-overline" style={{ color: "var(--on-mint)" }}>{members.length} family members</div>
          <h1 className="fpa-shout" style={{ margin: "var(--space-2) 0 0", fontSize: "clamp(40px, 6.2cqi, 84px)", lineHeight: 0.92, letterSpacing: "-0.04em" }}>Members and roles</h1>
        </div>
        <span className="fpa-avatars" style={{ paddingLeft: 10 }}>{members.slice(0, 8).map((m) => <Avatar key={m.id} member={m} />)}</span>
        {rules.mayAdd ? <button className="fpa-btn fpa-btn--ink" onClick={() => setDialog({})}><Icon name="person-add" />Add a profile</button> : null}
      </section>
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "var(--space-2)", padding: "var(--space-6) var(--gutter) 0" }}>
        {ROLES.map((r, i) => { const n = members.filter((m) => m.role === r).length; const c = CARD[r]; return (
          <div key={r} style={{ paddingTop: i % 2 ? "var(--space-5)" : 0 }}>
            <a href="#matrix" className={"fpa-rolecard fpa-pat " + c.pat} style={{ backgroundColor: `var(--${c.bg})`, color: `var(--${c.fg})` }}>
              <span className="fpa-shout" style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", fontSize: 12, lineHeight: "16px" }}><Icon name={ROLE_ICON[r]} />{cap(r)}</span>
              <span className="fpa-rolecard__n" style={r === "guest" ? { color: "var(--sun)" } : undefined}>{r === "guest" ? "0" : n}<span style={{ fontSize: 12, letterSpacing: 0, marginLeft: 6 }}>{r === "guest" ? "links" : n === 1 ? "person" : "people"}</span></span>
              <span style={{ fontSize: 13, lineHeight: "18px", fontWeight: 400 }}>{c.note}</span>
            </a>
          </div>
        ); })}
      </section>
      <section style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)", padding: "var(--space-6) var(--gutter) var(--space-7)" }}>
        <div className="fpa-row">
          <div className="fpa-search" style={{ flex: "1 1 220px", maxWidth: 360 }}><label className="fpa-sr" htmlFor="mem-q">Find a member</label><Icon name="search" /><input id="mem-q" className="fpa-input" type="search" placeholder="Find a member" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
          <span className="fpa-muted" role="status" style={{ fontSize: 13 }}>{q ? `${shown.length} of ${members.length} shown` : store.kind === "local" ? "Profiles are kept in this browser until sign-in is set up." : ""}</span>
        </div>
        {shown.length === 0 ? <div className="fpa-empty"><span className="fpa-empty__mark"><Icon name="search" className="fpa-icon--xl" /></span><div className="fpa-empty__title">Nobody matches</div><p>Try a different name, branch or role.</p><button className="fpa-btn" onClick={() => setQuery("")}>Clear the search</button></div> : (
        <div className="fpa-scroll">
          <table className="fpa-table fpa-table--stack" style={{ minWidth: 720 }}>
            <thead><tr><th>Member</th><th>Role</th><th>Branch</th><th>Change role</th><th><span className="fpa-sr">Actions</span></th></tr></thead>
            <tbody>
              {shown.map((m) => {
                const mayChange = m.id !== me.id && ROLES.indexOf(m.role) > ROLES.indexOf(me.role) && assignable.length > 0;
                return (
                  <tr key={m.id}>
                    <td><div className="fpa-table__who"><Avatar member={m} /><span><Link href={m.id === me.id ? "/profile" : "/profile/" + m.id} style={{ color: "inherit", fontWeight: 600 }}>{m.name}</Link>{m.id === me.id ? " (you)" : ""}<small>{m.livesIn ?? m.branch}</small></span></div></td>
                    <td><RoleBadge role={m.role} /></td>
                    <td>{m.branch ?? <span className="fpa-muted">Not set</span>}</td>
                    <td>{mayChange ? (<><label className="fpa-sr" htmlFor={"role-" + m.id}>Role for {m.name}</label><select id={"role-" + m.id} className="fpa-select" style={{ width: "auto", height: 40 }} value={m.role} onChange={(e) => change(m.id, m.name, e.target.value as Role)}>{assignable.map((r) => <option key={r} value={r}>{cap(r)}</option>)}</select></>) : <span className="fpa-muted" style={{ fontSize: 13 }}>{m.id === me.id ? "You cannot change your own role" : "Your role cannot change this"}</span>}</td>
                    <td><div className="fpa-actions">
                      <Link className="fpa-btn fpa-btn--icon fpa-btn--sm fpa-btn--ghost" href={m.id === me.id ? "/profile" : "/profile/" + m.id} aria-label={"Open the profile of " + m.name} title="Open profile"><Icon name="person" /></Link>
                      {rules.mayEdit(m) ? <button className="fpa-btn fpa-btn--icon fpa-btn--sm fpa-btn--ghost" aria-label={"Edit the profile of " + m.name} title="Edit profile" onClick={() => setDialog({ member: m })}><Icon name="edit" /></button> : null}
                      {rules.mayRemove(m) ? <button className="fpa-btn fpa-btn--icon fpa-btn--sm fpa-btn--ghost" aria-label={"Remove the profile of " + m.name} title="Remove profile" style={{ color: "var(--pepper)" }} onClick={() => remove(m)}><Icon name="trash" /></button> : null}
                    </div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
      </section>
      {dialog ? <ProfileDialog member={dialog.member} onClose={() => setDialog(null)} /> : null}
      <section id="matrix" className="fpa-pat fpa-pat--weave fpa-pat--on-dark" style={{ marginTop: "auto", backgroundColor: "var(--stage)", color: "var(--on-stage)", display: "flex", flexDirection: "column", gap: "var(--space-5)", padding: "var(--space-6) var(--gutter) var(--space-7)" }}>
        <div><div className="fpa-overline" style={{ color: "var(--on-stage)" }}>Permissions</div><h2 className="fpa-shout" style={{ margin: "var(--space-2) 0 0", fontSize: "clamp(32px, 4.6cqi, 60px)", lineHeight: 0.95, letterSpacing: "-0.04em", color: "var(--sun)" }}>What each role can do</h2></div>
        <div className="fpa-scroll" style={{ boxShadow: "12px 12px 0 var(--sun)" }}>
          <table className="fpa-table fpa-matrix fpa-matrix--pin" style={{ minWidth: 720, borderRadius: 0 }}>
            <caption className="fpa-sr">What each role can do</caption>
            <thead><tr><th scope="col">Capability</th>{ROLES.map((r) => <th key={r} scope="col"><RoleBadge role={r} /></th>)}</tr></thead>
            <tbody>
              {groups.flatMap((g) => [
                <tr key={g} className="fpa-matrix__group"><th colSpan={7} scope="colgroup">{g}</th></tr>,
                ...(Object.keys(CAPABILITIES) as Capability[]).filter((k) => CAPABILITIES[k].group === g).map((k) => (
                  <tr key={k}><th scope="row">{CAPABILITIES[k].label}</th>{ROLES.map((r) => { const v = grant(r, k); return (
                    <td key={r}>{v === "yes" ? <span className="fpa-can" data-can="yes"><Icon name="check" className="fpa-icon--sm" /><span className="fpa-sr">Allowed</span></span> : v === "no" ? <span className="fpa-can" data-can="no"><Icon name="minus" className="fpa-icon--sm" /><span className="fpa-sr">Not allowed</span></span> : <span className="fpa-can" data-can="own">{v === "own" ? "Own only" : "Link only"}</span>}</td>
                  ); })}</tr>
                )),
              ])}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
