"use client";
import { isLinked } from "@/lib/data/familyAlbum";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/Icon";
import { useUi } from "@/components/ui/Feedback";
import { Avatar, PhotoImage, useArchive, useLive, usePresence } from "./ArchiveProvider";
import { AlbumDialog, useAlbumRules } from "./AlbumParts";
import Uploader from "./Uploader";

type Filter = "all" | "review" | "favourites" | "mine" | "unnamed";
type Sort = "newest" | "oldest" | "title";

export default function LibraryView({ initialFilter = "all", heading = "The library" }: { initialFilter?: Filter; heading?: string }) {
  const { store, me, members, can } = useArchive();
  const ui = useUi();
  const loaded = useLive((s) => s.listPhotos(), ["photos"]);
  const photos = useMemo(() => loaded ?? [], [loaded]);
  const here = usePresence("library");
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [sort, setSort] = useState<Sort>("newest");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  // A search typed into either header arrives as ?q=, including while this screen is already open.
  const params = useSearchParams(), router = useRouter();
  const asked = params.get("q") ?? "";
  // A decade chosen on the home page or the overview arrives as ?from=1960&to=1969.
  const from = Number(params.get("from")) || undefined, to = Number(params.get("to")) || undefined;
  const albums = useLive((s) => s.listAlbums(), ["albums"]) ?? [];
  const albumRules = useAlbumRules();
  const [newAlbum, setNewAlbum] = useState(false);
  useEffect(() => { setQuery(asked); if (asked) setFilter(initialFilter); }, [asked, initialFilter]);
  // Photos deleted elsewhere drop out of the selection.
  useEffect(() => setPicked((c) => (c.every((id) => photos.some((p) => p.id === id)) ? c : c.filter((id) => photos.some((p) => p.id === id)))), [photos]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = photos.filter((p) =>
      (filter === "all" || (filter === "review" && p.needsReview) || (filter === "favourites" && p.favouriteBy.includes(me.id)) || (filter === "mine" && p.uploadedBy === me.id && !isLinked(p)) || (filter === "unnamed" && p.people.length === 0)) &&
      (!from || (p.takenYear !== undefined && p.takenYear >= from)) && (!to || (p.takenYear !== undefined && p.takenYear <= to)) &&
      (!q || [p.title, p.place, String(p.takenYear ?? ""), p.story, ...p.people].join(" ").toLowerCase().includes(q)));
    return [...list].sort((a, b) => sort === "title" ? a.title.localeCompare(b.title) : sort === "oldest" ? (a.takenYear ?? 9999) - (b.takenYear ?? 9999) : b.createdAt - a.createdAt);
  }, [photos, filter, sort, query, me.id, from, to]);
  const chosen = photos.filter((p) => picked.includes(p.id));
  const deletable = chosen.length > 0 && chosen.every((p) => can("photos.delete", p));
  const toggle = (id: string) => setPicked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  const n = (count: number) => `${count} photo${count === 1 ? "" : "s"}`;
  async function favourite() {
    const ok = await ui.run(async () => { for (const p of chosen) if (!p.favouriteBy.includes(me.id)) await store.updatePhoto(p.id, { favouriteBy: [...p.favouriteBy, me.id] }); return true; }, "The favourites were not saved");
    if (ok) { ui.toast(`${n(chosen.length)} added to your favourites`); setPicked([]); }
  }
  async function reviewed() {
    const mine = chosen.filter((p) => can("photos.edit", p));
    const ok = await ui.run(async () => { for (const p of mine) await store.updatePhoto(p.id, { needsReview: false }); await store.log(me.id, "reviewed", n(mine.length)); return true; }, "The photos were not marked");
    if (ok) { ui.toast(`${n(mine.length)} marked as reviewed`); setPicked([]); }
  }
  async function remove() {
    if (!deletable) return;
    if (!(await ui.confirm({ title: `Delete ${n(chosen.length)}?`, confirm: "Delete for everyone", danger: true, body: <p style={{ margin: 0 }}>The {chosen.length === 1 ? "photo and its comments are" : "photos and their comments are"} deleted for the whole family. This cannot be undone.</p> }))) return;
    const ok = await ui.run(async () => { for (const p of chosen) await store.deletePhoto(p.id); await store.log(me.id, "deleted", n(chosen.length)); return true; }, "Some photos were not deleted");
    if (ok) ui.toast(`${n(chosen.length)} deleted`);
    setPicked([]);
  }
  async function intoAlbum(albumId: string) {
    const album = albums.find((a) => a.id === albumId); if (!album) return;
    const ok = await ui.run(async () => { await store.addToAlbum(albumId, chosen.map((p) => p.id)); await store.log(me.id, `added ${n(chosen.length)} to`, album.title); return true; }, "The photos were not added");
    if (ok) { ui.toast(`${n(chosen.length)} added to "${album.title}"`); setPicked([]); }
  }
  const mine = albums.filter((a) => albumRules.mayChange(a));
  const selectable = shown.filter((p) => !picked.includes(p.id));
  const chip = (f: Filter, label: string, icon: string) => <button className="fpa-chip" aria-pressed={filter === f} onClick={() => setFilter(f)}><Icon name={icon} className="fpa-icon--sm" />{label}</button>;

  return (
    <>
      <section className="fpa-pat fpa-pat--weave fpa-pat--on-dark" style={{ backgroundColor: "var(--stage)", color: "var(--on-stage)", display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "var(--space-5) var(--space-6)", padding: "var(--space-5) var(--gutter) var(--space-6)" }}>
        <div style={{ flex: "999 1 420px", minWidth: 0 }}>
          <div className="fpa-overline" style={{ color: "var(--on-stage)" }}>Library, {n(photos.length)}{store.kind === "local" ? ", kept in this browser" : ""}</div>
          <h1 className="fpa-shout" style={{ margin: "var(--space-2) 0 0", fontSize: "clamp(34px, 5.4cqi, 72px)", lineHeight: 0.95, letterSpacing: "-0.04em", color: "var(--sun)" }}>{heading}</h1>
        </div>
        {here.length > 0 ? <div className="fpa-row" role="status"><span className="fpa-avatars">{here.map((m) => <Avatar key={m.id} member={m} />)}</span><span style={{ fontWeight: 400 }}>also here now</span></div> : null}
      </section>
      <section style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)", padding: "var(--space-5) var(--gutter) var(--space-6)" }}>
        <div className="fpa-row">
          <div className="fpa-search" style={{ flex: "1 1 220px", maxWidth: 360 }}><label className="fpa-sr" htmlFor="lib-q">Search this folder</label><Icon name="search" /><input id="lib-q" className="fpa-input" type="search" placeholder="Search names, places, years" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
          {chip("all", "All", "grid")}{chip("review", "Needs review", "clock")}{chip("favourites", "Favourites", "star")}{chip("mine", "My uploads", "upload")}{chip("unnamed", "Nobody named", "face")}
          {from || to ? <button className="fpa-chip" aria-pressed="true" onClick={() => router.replace(asked ? "?q=" + encodeURIComponent(asked) : "?")}><Icon name="calendar" className="fpa-icon--sm" />{from && to ? `${from} to ${to}` : from ? `From ${from}` : `Up to ${to}`}<Icon name="close" className="fpa-icon--sm" /></button> : null}
          <span className="fpa-spacer" />
          <label className="fpa-sr" htmlFor="lib-sort">Sort</label>
          <select id="lib-sort" className="fpa-select" style={{ width: "auto" }} value={sort} onChange={(e) => setSort(e.target.value as Sort)}><option value="newest">Newest added</option><option value="oldest">Oldest taken</option><option value="title">Title</option></select>
          {shown.length > 0 && selectable.length > 0 ? <button className="fpa-btn fpa-btn--sm" onClick={() => setPicked((c) => [...c, ...selectable.map((p) => p.id)])}><Icon name="check" className="fpa-icon--sm" />Select all {shown.length}</button> : null}
        </div>
        <div className="fpa-sr" role="status">{loaded === undefined ? "" : `${n(shown.length)} shown`}</div>
        {chosen.length > 0 ? (
          <div className="fpa-bulk" role="toolbar" aria-label="Selected photos">
            <span className="fpa-bulk__count"><button aria-label="Clear selection" style={{ width: 36, padding: 0, justifyContent: "center" }} onClick={() => setPicked([])}><Icon name="close" className="fpa-icon--sm" /></button>{chosen.length} selected</span>
            <button onClick={favourite}><Icon name="star" className="fpa-icon--sm" />Favourite</button>
            {chosen.some((p) => can("photos.edit", p)) ? <button onClick={reviewed}><Icon name="check" className="fpa-icon--sm" />Mark reviewed</button> : null}
            {albumRules.mayCreate ? (
              <><label className="fpa-sr" htmlFor="lib-album">Add the selected photos to an album</label>
              <select id="lib-album" className="fpa-select" style={{ width: "auto", height: 36, fontSize: 14 }} value="" onChange={(e) => { if (e.target.value === "new") setNewAlbum(true); else if (e.target.value) void intoAlbum(e.target.value); }}>
                <option value="">Add to album</option>{mine.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}<option value="new">New album from these</option>
              </select></>
            ) : null}
            {deletable ? <button data-danger="true" onClick={remove}><Icon name="trash" className="fpa-icon--sm" />Delete</button> : null}
          </div>
        ) : null}
        {loaded === undefined ? (
          <div aria-hidden="true" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "var(--space-3)" }}>{Array.from({ length: 8 }, (_, i) => <div key={i} className="fpa-skel" style={{ aspectRatio: "4 / 3" }} />)}</div>
        ) : shown.length === 0 ? (
          <div className="fpa-empty">
            <span className="fpa-empty__mark"><Icon name={photos.length === 0 ? "photo" : filter === "review" && !query ? "check" : "search"} className="fpa-icon--xl" /></span>
            <div className="fpa-empty__title">{photos.length === 0 ? "No photos yet" : filter === "review" && !query ? "Nothing waiting for review" : "No photos match"}</div>
            <p>{photos.length === 0 ? "Drop the first photos into the box below to start the archive." : filter === "review" && !query ? "Every photo has its names and dates. New uploads will wait here." : "Clear the search or choose another filter."}</p>
            {photos.length > 0 && (query || filter !== "all" || from || to) ? <button className="fpa-btn" onClick={() => { setQuery(""); setFilter("all"); if (from || to) router.replace("?"); }}>Show all photos</button> : null}
          </div>
        ) : (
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
      {newAlbum ? <AlbumDialog albums={albums} withPhotos={chosen.map((p) => p.id)} onClose={() => setNewAlbum(false)} onSaved={() => setPicked([])} /> : null}
    </>
  );
}
