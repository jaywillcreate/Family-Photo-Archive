"use client";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Icon from "@/components/Icon";
import { useUi } from "@/components/ui/Feedback";
import { initialsOf } from "@/lib/data/profile";
import { byId, generationLabel, generations, kin, rows as treeRows, unlinkPerson, years } from "@/lib/data/tree";
import type { Member, Person } from "@/lib/data/types";
import { Avatar, PhotoImage, useArchive, useLive } from "./ArchiveProvider";
import PersonDialog, { type PersonStart } from "./PersonDialog";

type Line = { d: string; union?: boolean };
const first = (p: Person) => p.name.split(/\s+/)[0];

/** A relative's picture: their profile's, when they have a profile with one, otherwise their initials. */
function Face({ person, profile, size }: { person: Person; profile?: Member; size?: "sm" | "lg" }) {
  return profile ? <Avatar member={{ ...profile, name: person.name }} size={size} /> : <span className={"fpa-avatar" + (size ? " fpa-avatar--" + size : "")} data-tone={person.tone || undefined}>{initialsOf(person.name)}</span>;
}
function Kin({ person, profile, selected, you, dim, onSelect }: { person: Person; profile?: Member; selected: boolean; you: boolean; dim: boolean; onSelect: () => void }) {
  return (
    <button className="fpa-kin" data-kin={person.id} data-you={you ? "true" : undefined} aria-current={selected ? "true" : undefined} onClick={onSelect} style={{ flex: "none", opacity: dim ? 0.3 : 1 }} title={person.name}>
      <Face person={person} profile={profile} />
      <span className="fpa-kin__text"><span className="fpa-kin__name">{person.name}</span><span className="fpa-kin__years">{person.died ? <Icon name="flame" className="fpa-icon--sm" /> : null}{years(person)}{you ? " · You" : ""}</span></span>
    </button>
  );
}

/** The family tree, drawn from the archive and editable by anyone whose role may edit it. */
export default function TreeView() {
  const { store, me, members, can } = useArchive();
  const ui = useUi();
  const loaded = useLive((s) => s.listPeople(), ["people"]);
  const photos = useLive((s) => s.listPhotos(), ["photos"]) ?? [];
  const people = useMemo(() => loaded ?? [], [loaded]);
  const [view, setView] = useState<"tree" | "list">("tree");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ person?: Person; start?: PersonStart } | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const map = useRef<HTMLDivElement>(null);
  const editable = can("tree.edit");

  const mine = people.find((p) => p.memberId === me.id);
  const gen = useMemo(() => generations(people), [people]);
  const grid = useMemo(() => treeRows(people), [people]);
  const selected = people.find((p) => p.id === picked) ?? mine ?? people[0];
  const q = query.trim().toLowerCase();
  const matches = (p: Person) => !q || [p.name, p.birthplace, p.livesIn, p.born, p.died].join(" ").toLowerCase().includes(q);
  const found = people.filter(matches);

  // Lines are measured from where the cards actually landed, so they stay true at any width.
  const draw = useCallback(() => {
    const el = map.current; if (!el) return;
    const base = el.getBoundingClientRect(), at = new Map<string, DOMRect>();
    el.querySelectorAll<HTMLElement>("[data-kin]").forEach((n) => at.set(n.dataset.kin!, n.getBoundingClientRect()));
    const x = (r: DOMRect) => r.left - base.left + r.width / 2, out: Line[] = [], done = new Set<string>();
    for (const p of people) {
      const me2 = at.get(p.id); if (!me2) continue;
      for (const partner of p.partnerIds) {
        const other = at.get(partner), key = [p.id, partner].sort().join("+");
        if (!other || done.has(key)) continue; done.add(key);
        const [l, r] = me2.left < other.left ? [me2, other] : [other, me2], y = l.top - base.top + l.height / 2;
        out.push({ d: `M${l.right - base.left} ${y}H${r.left - base.left}`, union: true });
      }
      const parents = p.parentIds.map((i) => at.get(i)).filter(Boolean) as DOMRect[];
      if (!parents.length) continue;
      const fromX = parents.reduce((n, r) => n + x(r), 0) / parents.length, fromY = parents.length > 1 ? parents[0].top - base.top + parents[0].height / 2 : parents[0].bottom - base.top;
      const toY = me2.top - base.top, midY = toY - 14;
      out.push({ d: `M${fromX} ${fromY}V${midY}H${x(me2)}V${toY}` });
    }
    setLines(out); setBox({ w: el.scrollWidth, h: el.scrollHeight });
  }, [people]);
  useLayoutEffect(() => { if (view === "tree") draw(); }, [draw, view, grid]);
  useEffect(() => {
    const el = map.current; if (!el || view !== "tree" || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => draw()); ro.observe(el);
    document.fonts?.ready.then(draw).catch(() => {});
    return () => ro.disconnect();
  }, [draw, view]);

  async function remove(p: Person) {
    const k = kin(people, p.id), ties = k.children.length + k.partners.length;
    const ok = await ui.confirm({
      title: `Remove ${p.name} from the tree?`, confirm: "Remove relative", danger: true,
      body: <><p style={{ margin: 0 }}>{p.name} and their story are removed from the family tree.{ties ? ` Their ${[k.partners.length ? "partner" : "", k.children.length ? (k.children.length === 1 ? "child" : `${k.children.length} children`) : ""].filter(Boolean).join(" and ")} stay${ties === 1 ? "s" : ""} in the tree, no longer linked to them.` : ""}</p><p style={{ margin: 0 }}>Photos they are named in keep the name. This cannot be undone.</p></>,
    });
    if (!ok) return;
    const done = await ui.run(async () => { await store.deletePerson(p.id, unlinkPerson(people, p.id)); await store.log(me.id, "removed from the family tree:", p.name); return true; }, "The relative was not removed");
    if (done) { setPicked(null); ui.toast(`${p.name} was removed from the tree`); }
  }

  const sel = selected ? kin(people, selected.id) : null;
  const selPhotos = selected ? photos.filter((p) => p.people.includes(selected.name)) : [];
  const selMember = selected?.memberId ? members.find((m) => m.id === selected.memberId) : undefined;
  const profileOf = (p: Person) => (p.memberId ? members.find((m) => m.id === p.memberId) : undefined);
  const offset = (i: number) => (mine ? i - (gen.get(mine.id) ?? 0) : undefined);
  const Pill = ({ p }: { p: Person }) => <button className="fpa-pill" style={{ font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer" }} onClick={() => setPicked(p.id)}><Face person={p} profile={profileOf(p)} size="sm" />{p.name}</button>;

  return (
    <main id="main" style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <section className="fpa-pat fpa-pat--lily fpa-pat--on-color" style={{ position: "relative", overflow: "hidden", backgroundColor: "var(--mint)", color: "var(--on-mint)", marginTop: "var(--space-4)", display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "var(--space-6)", padding: "var(--space-7) var(--gutter) var(--space-6)" }}>
        <div style={{ flex: "999 1 520px", minWidth: 0, position: "relative" }}>
          <div className="fpa-overline" style={{ color: "var(--on-mint)" }}>{loaded === undefined ? "Opening the tree" : `${people.length} relative${people.length === 1 ? "" : "s"}, ${grid.length} generation${grid.length === 1 ? "" : "s"}`}</div>
          <h1 className="fpa-shout" style={{ margin: "var(--space-2) 0 0", fontSize: "clamp(48px, 8cqi, 112px)", lineHeight: 0.92, letterSpacing: "-0.04em" }}>Family tree</h1>
        </div>
        <div style={{ flex: "1 1 420px", minWidth: 0, position: "relative", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <p style={{ margin: 0, fontSize: 17, lineHeight: "28px", fontWeight: 400, maxWidth: 420 }}>{editable ? "Choose a person to see their photos, or add the relatives nobody has entered yet." : "Choose a person to see their story and their photos."}</p>
          <div className="fpa-row">
            <div className="fpa-search" style={{ flex: "1 1 200px" }}><label className="fpa-sr" htmlFor="tq">Find a relative</label><Icon name="search" /><input id="tq" className="fpa-input" type="search" placeholder="Find a relative" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && found[0]) setPicked(found[0].id); }} /></div>
            <div className="fpa-seg" role="group" aria-label="Layout">
              <button aria-pressed={view === "tree"} onClick={() => setView("tree")}><Icon name="tree" className="fpa-icon--sm" />Tree</button>
              <button aria-pressed={view === "list"} onClick={() => setView("list")}><Icon name="list" className="fpa-icon--sm" />List</button>
            </div>
          </div>
          <div className="fpa-row">
            {editable ? <button className="fpa-btn fpa-btn--ink" onClick={() => setDialog({})}><Icon name="person-add" />Add a relative</button> : <span className="fpa-hint" style={{ color: "var(--on-mint)" }}><Icon name="lock" className="fpa-icon--sm" /> An Owner, Admin or Editor can change the tree.</span>}
            <span role="status" style={{ fontSize: 13, fontWeight: 400 }}>{q ? `${found.length} of ${people.length} match` : ""}</span>
          </div>
        </div>
      </section>

      {loaded === undefined ? <section style={{ padding: "var(--space-6) var(--gutter)" }}><div className="fpa-skel" style={{ height: 360 }} /></section>
      : people.length === 0 ? (
        <section style={{ padding: "var(--space-7) var(--gutter)" }}>
          <div className="fpa-empty"><span className="fpa-empty__mark"><Icon name="tree" className="fpa-icon--xl" /></span><div className="fpa-empty__title">The tree is empty</div><p>Start with the oldest relative you know of, then add their children.</p>{editable ? <button className="fpa-btn fpa-btn--ink" onClick={() => setDialog({})}><Icon name="person-add" />Add the first relative</button> : null}</div>
        </section>
      ) : view === "tree" ? (
        <section style={{ padding: "var(--space-6) var(--gutter)" }}>
          <div className="fpa-scroll fpa-tree" tabIndex={0} role="group" aria-label="Family tree, oldest generation first">
            <div ref={map} className="fpa-tree__map">
              <svg aria-hidden="true" width={box.w || undefined} height={box.h || undefined}>{lines.map((l, i) => <path key={i} d={l.d} className={"fpa-kin-line" + (l.union ? " fpa-kin-line--union" : "")} />)}</svg>
              {grid.map((row, i) => (
                <div key={i} className="fpa-tree__row">
                  <div className="fpa-tree__gen"><span className="fpa-tree__n">{String(i + 1).padStart(2, "0")}</span><span className="fpa-kin-gen">{generationLabel(offset(i), i)}</span></div>
                  <div className="fpa-tree__people">{row.map((p) => <Kin key={p.id} person={p} profile={profileOf(p)} selected={selected?.id === p.id} you={p.id === mine?.id} dim={!matches(p)} onSelect={() => setPicked(p.id)} />)}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="fpa-row" style={{ marginTop: "var(--space-3)", fontSize: 13, color: "var(--ink-muted)", gap: "var(--space-5)" }}>
            <span className="fpa-row" style={{ gap: "var(--space-2)" }}><svg aria-hidden="true" width="28" height="6"><path d="M0 3H28" className="fpa-kin-line fpa-kin-line--union" /></svg>Partners</span>
            <span className="fpa-row" style={{ gap: "var(--space-2)" }}><svg aria-hidden="true" width="28" height="6"><path d="M0 3H28" className="fpa-kin-line" /></svg>Parent and child</span>
            <span className="fpa-row" style={{ gap: "var(--space-2)" }}><Icon name="flame" className="fpa-icon--sm" />In remembrance</span>
          </div>
        </section>
      ) : (
        <section style={{ padding: "var(--space-6) var(--gutter)" }}>
          {found.length === 0 ? <div className="fpa-empty"><span className="fpa-empty__mark"><Icon name="search" className="fpa-icon--xl" /></span><div className="fpa-empty__title">Nobody matches</div><p>Try part of a name, a place or a year.</p><button className="fpa-btn" onClick={() => setQuery("")}>Clear the search</button></div> : (
            <div className="fpa-scroll">
              <table className="fpa-table fpa-table--stack" style={{ minWidth: 720 }}>
                <thead><tr><th>Relative</th><th>Years</th><th>Born in</th><th>Parents</th><th><span className="fpa-sr">Actions</span></th></tr></thead>
                <tbody>{[...found].sort((a, b) => a.name.localeCompare(b.name)).map((p) => { const k = kin(people, p.id); return (
                  <tr key={p.id} aria-selected={selected?.id === p.id}>
                    <td><div className="fpa-table__who"><Face person={p} profile={profileOf(p)} /><span><button onClick={() => setPicked(p.id)} style={{ border: 0, background: "none", padding: 0, font: "inherit", fontWeight: 600, color: "inherit", textDecoration: "underline", cursor: "pointer", textAlign: "left" }}>{p.name}</button><small>{generationLabel(offset(gen.get(p.id) ?? 0), gen.get(p.id) ?? 0)}</small></span></div></td>
                    <td>{years(p)}</td>
                    <td>{p.birthplace ?? <span className="fpa-muted">Not entered</span>}</td>
                    <td>{k.parents.length ? k.parents.map((x) => x.name).join(" and ") : <span className="fpa-muted">Not entered</span>}</td>
                    <td><div className="fpa-actions">{editable ? <><button className="fpa-btn fpa-btn--icon fpa-btn--sm fpa-btn--ghost" aria-label={"Edit " + p.name} title="Edit" onClick={() => setDialog({ person: p })}><Icon name="edit" /></button><button className="fpa-btn fpa-btn--icon fpa-btn--sm fpa-btn--ghost" aria-label={"Remove " + p.name} title="Remove" style={{ color: "var(--pepper)" }} onClick={() => remove(p)}><Icon name="trash" /></button></> : null}</div></td>
                  </tr>
                ); })}</tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {selected && sel ? (
        <section aria-live="polite" style={{ display: "flex", flexWrap: "wrap", marginTop: "auto" }}>
          <div className="fpa-pat fpa-pat--rays fpa-pat--on-color" style={{ flex: "999 1 480px", minWidth: 0, backgroundColor: "var(--sun)", color: "var(--on-sun)", padding: "var(--space-6) var(--gutter) var(--space-7)", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
            <div className="fpa-row">
              <span style={{ display: "inline-flex", borderRadius: "50%", boxShadow: "6px 6px 0 var(--stage)" }}><Face person={selected} profile={selMember} size="lg" /></span>
              <div><div className="fpa-overline" style={{ color: "var(--on-sun)" }}>{selected.died ? "In remembrance" : selected.id === mine?.id ? "You" : "Selected"}, {years(selected)}</div>
                {sel.parents.length ? <div style={{ fontWeight: 400 }}>Child of {sel.parents.map(first).join(" and ")}</div> : null}</div>
            </div>
            <h2 className="fpa-shout" style={{ margin: 0, fontSize: "clamp(34px, 5.4cqi, 72px)", lineHeight: 0.95, letterSpacing: "-0.04em", overflowWrap: "anywhere" }}>{selected.name}</h2>
            <dl className="fpa-facts" style={{ margin: 0, fontSize: 15, lineHeight: "22px" }}>
              {selected.born || selected.birthplace ? <><dt style={{ color: "inherit" }}><Icon name="calendar" className="fpa-icon--sm" />Born</dt><dd>{[selected.born, selected.birthplace].filter(Boolean).join(", ")}</dd></> : null}
              {selected.died ? <><dt style={{ color: "inherit" }}><Icon name="flame" className="fpa-icon--sm" />Died</dt><dd>{selected.died}</dd></> : null}
              {selected.livesIn ? <><dt style={{ color: "inherit" }}><Icon name="pin" className="fpa-icon--sm" />{selected.died ? "Lived" : "Lives"}</dt><dd>{selected.livesIn}</dd></> : null}
            </dl>
            {selected.story ? <blockquote style={{ margin: 0, maxWidth: 600, fontSize: 18, lineHeight: "28px", fontWeight: 400, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{selected.story}</blockquote> : editable ? <p style={{ margin: 0, fontWeight: 400 }}>Nobody has written {first(selected)}&apos;s story yet.</p> : null}
            {([["Partner", sel.partners], ["Parents", sel.parents], ["Children", sel.children], ["Brothers and sisters", sel.siblings]] as [string, Person[]][]).filter(([, list]) => list.length).map(([label, list]) => (
              <div key={label} style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}><div className="fpa-overline" style={{ color: "var(--on-sun)" }}>{label}</div><div className="fpa-row" style={{ gap: "var(--space-2)" }}>{list.map((p) => <Pill key={p.id} p={p} />)}</div></div>
            ))}
            <div className="fpa-row" style={{ marginTop: "var(--space-2)" }}>
              {editable ? <button className="fpa-btn fpa-btn--ink" onClick={() => setDialog({ person: selected })}><Icon name="edit" />Edit</button> : null}
              {editable ? <button className="fpa-btn" onClick={() => setDialog({ start: { childOf: selected } })}><Icon name="plus" />Child</button> : null}
              {editable && sel.partners.length === 0 ? <button className="fpa-btn" onClick={() => setDialog({ start: { partnerOf: selected } })}><Icon name="union" />Partner</button> : null}
              {editable && selected.parentIds.length < 2 ? <button className="fpa-btn" onClick={() => setDialog({ start: { parentOf: selected } })}><Icon name="generations" />Parent</button> : null}
              {selMember ? <Link className="fpa-btn" href={selMember.id === me.id ? "/profile" : "/profile/" + selMember.id}><Icon name="person" />Open profile</Link> : null}
              {editable ? <button className="fpa-btn fpa-btn--ghost" onClick={() => remove(selected)}><Icon name="trash" />Remove</button> : null}
            </div>
          </div>
          <div className="fpa-pat fpa-pat--weave fpa-pat--on-dark" style={{ flex: "1 1 380px", minWidth: 0, backgroundColor: "var(--stage)", color: "var(--on-stage)", padding: "var(--space-6) var(--gutter) var(--space-7) var(--space-6)", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
            <div style={{ display: "flex", alignItems: "flex-end", gap: "var(--space-3)" }}>
              <h2 className="fpa-shout" style={{ margin: 0, flex: 1, fontSize: 22, lineHeight: "26px", color: "var(--sun)" }}>Photos of {first(selected)}</h2>
              {selPhotos.length > 6 ? <Link className="fpa-btn fpa-btn--sm fpa-btn--accent" href={"/portal/library?q=" + encodeURIComponent(selected.name)}>All {selPhotos.length}<Icon name="arrow-right" className="fpa-icon--sm" /></Link> : null}
            </div>
            {selPhotos.length ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(104px, 1fr))", gap: 8 }}>
                {selPhotos.slice(0, 6).map((p) => <Link key={p.id} href={"/photos/" + p.id} aria-label={"Open " + p.title} style={{ display: "block" }}><PhotoImage photo={p} style={{ aspectRatio: "1" }} /></Link>)}
              </div>
            ) : <p style={{ margin: 0, maxWidth: 360 }}>No photo names {first(selected)} yet. Open a photo and choose who is in it.</p>}
            <Link className="fpa-btn fpa-btn--sm" href="/portal/library" style={{ alignSelf: "flex-start", marginTop: "auto" }}><Icon name="photo" className="fpa-icon--sm" />Open the library</Link>
          </div>
        </section>
      ) : null}

      {dialog ? <PersonDialog person={dialog.person} start={dialog.start} people={people} onClose={() => setDialog(null)} onSaved={(id) => setPicked(id)} /> : null}
    </main>
  );
}
