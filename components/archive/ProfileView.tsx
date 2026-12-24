"use client";
import { isLinked } from "@/lib/data/familyAlbum";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import Icon from "@/components/Icon";
import { useUi } from "@/components/ui/Feedback";
import type { Photo } from "@/lib/data/types";
import { CAPABILITIES, grant, type Capability, type Role } from "@/lib/permissions";
import { Avatar, PhotoImage, useArchive, useLive } from "./ArchiveProvider";
import ProfileDialog, { useProfileRules, useRemoveProfile } from "./ProfileDialog";

const cap = (r: string) => r[0].toUpperCase() + r.slice(1);
const ROLE_SUMMARY: Record<Role, string> = {
  owner: "can do everything in the archive, including managing members, storage and settings.",
  admin: "can manage members, review content and edit anything in the archive.",
  editor: "can edit any photo, album and the family tree, and share outside the family.",
  contributor: "can upload photos, and edit and organise their own.",
  viewer: "can look at everything, comment and download originals.",
  guest: "sees only what a share link shows.",
};
type Tab = "of" | "uploads" | "favourites" | "access";
// The collage beside the name: photo slots and pattern tiles, in the order the grid places them.
const COLLAGE: ({ photo: number; span?: React.CSSProperties } | { pat: string; bg: string; ink: string })[] = [
  { photo: 0, span: { gridColumn: "span 2", gridRow: "span 2" } }, { photo: 1 },
  { pat: "weave", bg: "hibiscus", ink: "maroon" }, { pat: "lily", bg: "forest", ink: "mint" },
  { photo: 2 }, { photo: 3, span: { gridColumn: "span 2" } }, { pat: "louvre", bg: "stage", ink: "sun" }, { photo: 4 },
];

function PhotoGrid({ photos, empty }: { photos: Photo[]; empty: React.ReactNode }) {
  if (photos.length === 0) return <>{empty}</>;
  return (
    <div className="fpa-photo-grid">
      {photos.map((p) => (
        <article key={p.id} className="fpa-photo-card">
          <Link href={"/photos/" + p.id} aria-label={"Open " + p.title} style={{ display: "block" }}><PhotoImage photo={p} /></Link>
          <div className="fpa-photo-card__foot"><div style={{ minWidth: 0 }}>
            <div className="fpa-photo-card__title">{p.title}</div>
            <div className="fpa-photo-card__meta"><Icon name={p.takenYear ? "pin" : "calendar"} className="fpa-icon--sm" />{[p.place, p.takenYear].filter(Boolean).join(", ") || "Date unknown"}</div>
          </div></div>
        </article>
      ))}
    </div>
  );
}
function Empty({ icon, title, children }: { icon: string; title: string; children: React.ReactNode }) {
  return <div className="fpa-empty"><span className="fpa-empty__mark"><Icon name={icon} className="fpa-icon--xl" /></span><div className="fpa-empty__title">{title}</div>{children}</div>;
}

/** A profile page: `id` for a relative's, none for your own. Everything on it is read live from the archive. */
export default function ProfileView({ id }: { id?: string }) {
  const { store, me, members, setMe } = useArchive();
  const ui = useUi();
  const router = useRouter();
  const rules = useProfileRules();
  const remove = useRemoveProfile();
  const photos = useLive((s) => s.listPhotos(), ["photos"]);
  const [tab, setTab] = useState<Tab>("of");
  const [dialog, setDialog] = useState<"edit" | "add" | null>(null);

  const member = id ? members.find((m) => m.id === id) : me;
  const sets = useMemo(() => {
    const all = photos ?? [];
    return member ? { of: all.filter((p) => p.people.includes(member.name)), uploads: all.filter((p) => p.uploadedBy === member.id && !isLinked(p)), favourites: all.filter((p) => p.favouriteBy.includes(member.id)) } : { of: [], uploads: [], favourites: [] };
  }, [photos, member]);

  if (!member) return (
    <main id="main" style={{ padding: "var(--space-7) var(--gutter)", flex: 1 }}>
      <Empty icon="person" title="Profile not found"><p>This profile may have been removed.</p><Link className="fpa-btn fpa-btn--ink" href="/portal/members"><Icon name="people" />See all members</Link></Empty>
    </main>
  );

  const self = member.id === me.id, first = member.name.split(/\s+/)[0];
  const collage = [...sets.of, ...sets.uploads.filter((p) => !sets.of.includes(p))].slice(0, 5);
  const facts = [
    member.branch ? { icon: "tree", text: member.branch } : null, member.livesIn ? { icon: "pin", text: "Lives in " + member.livesIn } : null,
    member.born ? { icon: "calendar", text: "Born " + member.born } : null, member.email && (self || rules.mayEdit(member)) ? { icon: "mail", text: member.email } : null,
  ].filter(Boolean) as { icon: string; text: string }[];
  const tabs: { id: Tab; icon: string; label: string; count?: number }[] = [
    { id: "of", icon: "face", label: self ? "Photos of me" : `Photos of ${first}`, count: sets.of.length },
    { id: "uploads", icon: "upload", label: self ? "My uploads" : "Uploads", count: sets.uploads.length },
    { id: "favourites", icon: "star", label: "Favourites", count: sets.favourites.length },
    { id: "access", icon: "key", label: "Access" },
  ];
  const stats = [
    { tone: "sun", icon: "upload", label: "Photos added", value: sets.uploads.length, note: sets.uploads.length ? "Open the uploads" : "None yet", tab: "uploads" as Tab },
    { tone: "forest", icon: "face", label: self ? "Photos of you" : `Photos of ${first}`, value: sets.of.length, note: "Named in the archive", tab: "of" as Tab },
    { tone: "hibiscus", icon: "star", label: "Favourites", value: sets.favourites.length, note: "Starred photos", tab: "favourites" as Tab },
    { tone: "ember", icon: "key", label: "Role", value: cap(member.role), note: member.joinedAt ? "Member since " + new Date(member.joinedAt).getFullYear() : "Family member", tab: "access" as Tab },
  ];
  const groups = [...new Set(Object.values(CAPABILITIES).map((c) => c.group))];
  const open = (t: Tab) => { setTab(t); document.getElementById("profile-tabs")?.scrollIntoView({ block: "start" }); };
  async function removeThis() { if (await remove(member!)) router.push(self ? "/" : "/portal/members"); }

  return (
    <main id="main" style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <section style={{ display: "flex", flexWrap: "wrap", marginTop: "var(--space-4)" }}>
        <div className="fpa-pat fpa-pat--louvre fpa-pat--on-color" style={{ flex: "999 1 520px", minWidth: 0, position: "relative", overflow: "hidden", backgroundColor: "var(--sun)", color: "var(--on-sun)", padding: "var(--space-7) var(--gutter)", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: "var(--space-4)", justifyContent: "flex-end", minHeight: "var(--hero-h, 460px)" }}>
          <div className="fpa-row" style={{ position: "relative" }}>
            <span style={{ display: "inline-flex", borderRadius: "50%", boxShadow: "8px 8px 0 var(--stage)" }}><Avatar member={member} size="xl" /></span>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)", alignItems: "flex-start" }}>
              <div className="fpa-overline" style={{ color: "var(--on-sun)" }}>{self ? "Your profile" : "Family profile"}</div>
              <span className="fpa-badge" style={{ background: "var(--stage)", color: "var(--sun)" }}><Icon name="key" className="fpa-icon--sm" />{cap(member.role)}</span>
            </div>
          </div>
          <h1 className="fpa-shout" style={{ position: "relative", margin: 0, fontSize: "clamp(44px, 8cqi, 112px)", lineHeight: 0.92, letterSpacing: "-0.04em", overflowWrap: "anywhere" }}>{member.name}</h1>
          {facts.length ? <ul className="fpa-profile-hero__facts" style={{ position: "relative" }}>{facts.map((f) => <li key={f.icon}><Icon name={f.icon} className="fpa-icon--sm" />{f.text}</li>)}</ul> : null}
          {member.bio ? <p style={{ position: "relative", margin: 0, maxWidth: 560, fontSize: 17, lineHeight: "26px", fontWeight: 400, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{member.bio}</p>
            : self ? <p style={{ position: "relative", margin: 0, maxWidth: 480, fontWeight: 400 }}>Tell the family where you fit in. Add a picture and a few words about yourself.</p> : null}
          <div className="fpa-row" style={{ position: "relative" }}>
            {rules.mayEdit(member) ? <button className="fpa-btn fpa-btn--ink" onClick={() => setDialog("edit")}><Icon name="edit" />Edit profile</button> : null}
            {!self && store.kind === "local" ? <button className="fpa-btn" onClick={() => { setMe(member.id); ui.toast(`You are now using the archive as ${member.name}`); router.push("/profile"); }}><Icon name="person" />Use this profile</button> : null}
            {self ? <Link className="fpa-btn" href="/portal/settings"><Icon name="settings" />Settings</Link> : null}
            {rules.mayRemove(member) ? <button className="fpa-btn fpa-btn--ghost" onClick={removeThis}><Icon name="trash" />Remove profile</button> : null}
          </div>
          {self && !rules.mayRemove(member) && rules.whyNotRemove(member) ? <p className="fpa-hint" style={{ position: "relative", margin: 0, color: "var(--on-sun)" }}><Icon name="info" className="fpa-icon--sm" /> Your profile cannot be removed yet. {rules.whyNotRemove(member)}</p> : null}
        </div>
        <div aria-hidden={collage.length === 0} style={{ flex: "1 1 460px", minWidth: 0, display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gridAutoRows: "minmax(var(--qrow, 150px), 1fr)", gap: 8, background: "var(--stage)", borderLeft: "8px solid var(--stage)" }}>
          {COLLAGE.map((c, i) => "pat" in c
            ? <div key={i} aria-hidden="true" className={"fpa-pat fpa-pat--" + c.pat} style={{ backgroundColor: `var(--${c.bg})`, ["--pat" as string]: `var(--${c.ink})` }} />
            : collage[c.photo]
              ? <Link key={i} href={"/photos/" + collage[c.photo].id} aria-label={"Open " + collage[c.photo].title} style={{ display: "flex", ...c.span }}><PhotoImage photo={collage[c.photo]} style={{ aspectRatio: "auto", height: "100%" }} /></Link>
              : <div key={i} aria-hidden="true" className={"fpa-pat fpa-pat--" + ["waters", "lily", "weave", "louvre", "waters"][c.photo]} style={{ backgroundColor: `var(--${["mint", "sun", "ember", "forest", "hibiscus"][c.photo]})`, ["--pat" as string]: `var(--${["forest", "ember", "maroon", "leaf", "maroon"][c.photo]})`, ...c.span }} />)}
        </div>
      </section>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "var(--space-3)", padding: "var(--space-6) var(--gutter) 0" }}>
        {stats.map((s, i) => (
          <div key={s.label} style={{ paddingTop: i % 2 ? "var(--space-6)" : 0 }}>
            <button className="fpa-stat" data-tone={s.tone} onClick={() => open(s.tab)} style={{ width: "100%", font: "inherit", textAlign: "left", cursor: "pointer" }}>
              <div className="fpa-stat__label"><Icon name={s.icon} />{s.label}</div>
              <div><div className="fpa-stat__value" style={typeof s.value === "string" ? { fontSize: "clamp(22px, 3cqi, 34px)" } : undefined}>{photos === undefined && typeof s.value === "number" ? "…" : s.value}</div><div className="fpa-stat__note">{s.note}</div></div>
            </button>
          </div>
        ))}
      </section>

      <div id="profile-tabs" className="fpa-tabs" role="tablist" aria-label="Profile sections" style={{ margin: "var(--space-7) var(--gutter) 0", scrollMarginTop: "var(--space-4)" }}>
        {tabs.map((t) => (
          <button key={t.id} id={"tab-" + t.id} className="fpa-tab" role="tab" aria-selected={tab === t.id} aria-controls="profile-panel" tabIndex={tab === t.id ? 0 : -1} onClick={() => setTab(t.id)}
            onKeyDown={(e) => { const i = tabs.findIndex((x) => x.id === tab), n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : -1; if (n >= 0 && n < tabs.length) { setTab(tabs[n].id); document.getElementById("tab-" + tabs[n].id)?.focus(); } }}>
            <Icon name={t.icon} />{t.label}{t.count !== undefined ? <span className="fpa-badge">{t.count}</span> : null}
          </button>
        ))}
      </div>
      <section id="profile-panel" role="tabpanel" aria-labelledby={"tab-" + tab} tabIndex={0} style={{ padding: "var(--space-5) var(--gutter) var(--space-7)", minHeight: 240 }}>
        {tab === "of" ? <PhotoGrid photos={sets.of} empty={<Empty icon="face" title={self ? "Nobody has named you yet" : `${first} is not named in any photo yet`}><p>Open a photo and choose who is in it. Named photos gather here.</p><Link className="fpa-btn fpa-btn--ink" href="/portal/library"><Icon name="photo" />Open the library</Link></Empty>} /> : null}
        {tab === "uploads" ? <PhotoGrid photos={sets.uploads} empty={<Empty icon="upload" title="No uploads yet"><p>{self ? "Photos you add to the archive show up here." : `Photos ${first} adds to the archive show up here.`}</p>{self ? <Link className="fpa-btn fpa-btn--ink" href="/portal/library"><Icon name="upload" />Add photos</Link> : null}</Empty>} /> : null}
        {tab === "favourites" ? <PhotoGrid photos={sets.favourites} empty={<Empty icon="star" title="No favourites yet"><p>Star a photo to keep it close. Favourites are personal to each profile.</p></Empty>} /> : null}
        {tab === "access" ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-6)" }}>
            <div className="fpa-pat fpa-pat--weave fpa-pat--on-dark" style={{ flex: "1 1 280px", background: "var(--stage)", color: "var(--on-stage)", padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)", minWidth: 0, alignSelf: "flex-start" }}>
              <div className="fpa-overline" style={{ color: "var(--on-stage)" }}>{self ? "Your access" : `${first}'s access`}</div>
              <div className="fpa-shout" style={{ fontSize: 30, lineHeight: "34px", color: "var(--sun)" }}>{cap(member.role)}</div>
              <p style={{ margin: 0, maxWidth: 380 }}>{self ? "You " : `${first} `}{ROLE_SUMMARY[member.role]}</p>
              <Link className="fpa-btn fpa-btn--sm fpa-btn--accent" href="/portal/members#matrix" style={{ alignSelf: "flex-start", marginTop: "var(--space-3)" }}><Icon name="key" className="fpa-icon--sm" />See all roles</Link>
            </div>
            <div style={{ flex: "999 1 420px", minWidth: 0, display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
              {groups.map((g) => (
                <div key={g}>
                  <div className="fpa-overline">{g}</div>
                  <ul className="fpa-caplist">
                    {(Object.keys(CAPABILITIES) as Capability[]).filter((k) => CAPABILITIES[k].group === g).map((k) => { const v = grant(member.role, k); return (
                      <li key={k} data-can={v}><span className="fpa-can" data-can={v === "yes" ? "yes" : v === "no" ? "no" : "own"}>{v === "yes" ? <Icon name="check" className="fpa-icon--sm" /> : v === "no" ? <Icon name="minus" className="fpa-icon--sm" /> : v === "own" ? "Own only" : "Link only"}</span><span>{CAPABILITIES[k].label}<span className="fpa-sr">{v === "yes" ? ": allowed" : v === "no" ? ": not allowed" : ""}</span></span></li>
                    ); })}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <section className="fpa-pat fpa-pat--lily fpa-pat--on-color" style={{ backgroundColor: "var(--mint)", color: "var(--on-mint)", padding: "var(--space-6) var(--gutter) var(--space-7)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "var(--space-4)" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="fpa-overline" style={{ color: "var(--on-mint)" }}>{members.length} family profiles</div>
            <h2 className="fpa-shout" style={{ margin: "var(--space-2) 0 0", fontSize: "clamp(30px, 4.4cqi, 56px)", lineHeight: 0.95, letterSpacing: "-0.04em" }}>The family</h2>
          </div>
          {rules.mayAdd ? <button className="fpa-btn fpa-btn--ink" onClick={() => setDialog("add")}><Icon name="person-add" />Add a profile</button> : null}
        </div>
        <nav aria-label="Family profiles" style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)" }}>
          {members.map((m) => <Link key={m.id} className="fpa-pill" href={m.id === me.id ? "/profile" : "/profile/" + m.id} aria-current={m.id === member.id ? "page" : undefined}><Avatar member={m} small />{m.name}{m.id === me.id ? " (you)" : ""}</Link>)}
        </nav>
      </section>

      {dialog === "edit" ? <ProfileDialog member={member} onClose={() => setDialog(null)} /> : null}
      {dialog === "add" ? <ProfileDialog onClose={() => setDialog(null)} onSaved={(m) => router.push("/profile/" + m.id)} /> : null}
    </main>
  );
}
