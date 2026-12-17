"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/Icon";
import { Avatar, PhotoImage, useArchive, useLive, usePresence } from "./ArchiveProvider";
import Uploader from "./Uploader";

type Filter = "all" | "review" | "favourites" | "mine";
type Sort = "newest" | "oldest" | "title";

export default function LibraryView({ initialFilter = "all", heading = "Berbice, 1958 to 1971" }: { initialFilter?: Filter; heading?: string }) {
  const { store, me, members, can } = useArchive();
  const photos = useLive((s) => s.listPhotos(), ["photos"]) ?? [];
  const here = usePresence("library");
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [sort, setSort] = useState<Sort>("newest");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  // A search typed into the site header arrives as ?q=
  useEffect(() => { const q = new URLSearchParams(window.location.search).get("q"); if (q) setQuery(q); }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = photos.filter((p) =>
      (filter === "all" || (filter === "review" && p.needsReview) || (filter === "favourites" && p.favouriteBy.includes(me.id)) || (filter === "mine" && p.uploadedBy === me.id)) &&
      (!q || [p.title, p.place, String(p.takenYear ?? ""), ...p.people].join(" ").toLowerCase().includes(q)));
    return list.sort((a, b) => sort === "title" ? a.title.localeCompare(b.title) : sort === "oldest" ? (a.takenYear ?? 9999) - (b.takenYear ?? 9999) : b.createdAt - a.createdAt);
  }, [photos, filter, sort, query, me.id]);
  const chosen = photos.filter((p) => picked.includes(p.id));
  const deletable = chosen.length > 0 && chosen.every((p) => can("photos.delete", p));
  const toggle = (id: string) => setPicked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  async function favourite() {
    for (const p of chosen) await store.updatePhoto(p.id, { favouriteBy: p.favouriteBy.includes(me.id) ? p.favouriteBy : [...p.favouriteBy, me.id] });
    setPicked([]);
  }
  async function reviewed() {
    for (const p of chosen) if (can("photos.edit", p)) await store.updatePhoto(p.id, { needsReview: false });
    await store.log(me.id, "reviewed", `${chosen.length} photo${chosen.length === 1 ? "" : "s"}`); setPicked([]);
  }
  async function remove() {
    if (!deletable || !window.confirm(`Delete ${chosen.length} photo${chosen.length === 1 ? "" : "s"} for everyone? This cannot be undone.`)) return;
    for (const p of chosen) await store.deletePhoto(p.id);
    await store.log(me.id, "deleted", `${chosen.length} photo${chosen.length === 1 ? "" : "s"}`); setPicked([]);
  }
  const chip = (f: Filter, label: string, icon: string) => <button className="fpa-chip" aria-pressed={filter === f} onClick={() => setFilter(f)}><Icon name={icon} className="fpa-icon--sm" />{label}</button>;

  return (
    <>
      <section className="fpa-pat fpa-pat--weave fpa-pat--on-dark" style={{ backgroundColor: "var(--stage)", color: "var(--on-stage)", display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "var(--space-5) var(--space-6)", padding: "var(--space-5) var(--gutter) var(--space-6)" }}>
        <div style={{ flex: "999 1 420px", minWidth: 0 }}>
          <div className="fpa-overline" style={{ color: "var(--on-stage)" }}>Library, {photos.length} photos{store.kind === "local" ? ", kept in this browser" : ""}</div>
          <h1 className="fpa-shout" style={{ margin: "var(--space-2) 0 0", fontSize: "clamp(34px, 5.4cqi, 72px)", lineHeight: 0.95, letterSpacing: "-0.04em", color: "var(--sun)" }}>{heading}</h1>
        </div>
        {here.length > 0 ? <div className="fpa-row" role="status"><span className="fpa-avatars">{here.map((m) => <Avatar key={m.id} member={m} />)}</span><span style={{ fontWeight: 400 }}>also here now</span></div> : null}
      </section>
      <section style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)", padding: "var(--space-5) var(--gutter) var(--space-6)" }}>
        <div className="fpa-row">
          <div className="fpa-search" style={{ flex: "1 1 220px", maxWidth: 360 }}><label className="fpa-sr" htmlFor="lib-q">Search this folder</label><Icon name="search" /><input id="lib-q" className="fpa-input" placeholder="Search names, places, years" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
          {chip("all", "All", "grid")}{chip("review", "Needs review", "clock")}{chip("favourites", "Favourites", "star")}{chip("mine", "My uploads", "upload")}
          <span className="fpa-spacer" />
          <label className="fpa-sr" htmlFor="lib-sort">Sort</label>
          <select id="lib-sort" className="fpa-select" style={{ width: "auto" }} value={sort} onChange={(e) => setSort(e.target.value as Sort)}><option value="newest">Newest added</option><option value="oldest">Oldest taken</option><option value="title">Title</option></select>
        </div>
        {chosen.length > 0 ? (
          <div className="fpa-bulk" role="toolbar" aria-label="Selected photos">
            <span className="fpa-bulk__count"><button aria-label="Clear selection" style={{ width: 36, padding: 0, justifyContent: "center" }} onClick={() => setPicked([])}><Icon name="close" className="fpa-icon--sm" /></button>{chosen.length} selected</span>
            <button onClick={favourite}><Icon name="star" className="fpa-icon--sm" />Favourite</button>
            {chosen.some((p) => can("photos.edit", p)) ? <button onClick={reviewed}><Icon name="check" className="fpa-icon--sm" />Mark reviewed</button> : null}
            {deletable ? <button data-danger="true" onClick={remove}><Icon name="trash" className="fpa-icon--sm" />Delete</button> : null}
          </div>
        ) : null}
        {shown.length === 0 ? <p role="status" style={{ margin: "var(--space-5) 0" }}>No photos match. Clear the search or choose another filter.</p> : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "var(--space-3)" }}>
            {shown.map((p) => {
              const by = members.find((m) => m.id === p.uploadedBy);
              return (
                <article key={p.id} className="fpa-photo-card" style={{ width: "auto" }} aria-selected={picked.includes(p.id)}>
                  <label className="fpa-check fpa-photo-card__pick"><input type="checkbox" checked={picked.includes(p.id)} onChange={() => toggle(p.id)} aria-label={"Select " + p.title} /><span><Icon name="check" className="fpa-icon--sm" /></span></label>
                  <Link href={"/photos/" + p.id} aria-label={"Open " + p.title} style={{ display: "block" }}><PhotoImage photo={p} /></Link>
                  <div className="fpa-photo-card__foot"><div style={{ minWidth: 0 }}><div className="fpa-photo-card__title">{p.title}</div><div className="fpa-photo-card__meta"><Icon name={p.takenYear ? "pin" : "calendar"} className="fpa-icon--sm" />{[p.place, p.takenYear].filter(Boolean).join(", ") || "Date unknown"}</div></div></div>
                  <div className="fpa-photo-card__foot"><span className="fpa-avatars">{by ? <Avatar member={by} small /> : null}</span>{p.needsReview ? <span className="fpa-badge fpa-badge--sun"><Icon name="clock" className="fpa-icon--sm" />Review</span> : p.favouriteBy.includes(me.id) ? <span className="fpa-badge"><Icon name="star" className="fpa-icon--sm" />Favourite</span> : null}</div>
                </article>
              );
            })}
          </div>
        )}
      </section>
      <Uploader />
    </>
  );
}
