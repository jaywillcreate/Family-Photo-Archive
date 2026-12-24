"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import Icon from "@/components/Icon";
import { useUi } from "@/components/ui/Feedback";
import { initialsOf } from "@/lib/data/profile";
import type { Photo } from "@/lib/data/types";
import { AlbumDialog, PhotoPicker, useAlbumRules } from "./AlbumParts";
import { Avatar, PhotoImage, useArchive, useLive } from "./ArchiveProvider";
import { FamilyAlbumBar } from "./FamilyAlbum";
import { Empty, placeYear, plural } from "./parts";
import Uploader from "./Uploader";

type Filter = "all" | "me" | "favourites" | "unnamed";
// How the wall is laid out: the spans repeat every seven photos.
const SPANS = [{ c: 5, r: 3 }, { c: 4, r: 2 }, { c: 3, r: 2 }, { c: 3, r: 1 }, { c: 4, r: 1 }, { c: 4, r: 2 }, { c: 3, r: 2 }];

export default function AlbumView({ id }: { id: string }) {
  const { store, me, members } = useArchive();
  const ui = useUi();
  const router = useRouter();
  const rules = useAlbumRules();
  const albums = useLive((s) => s.listAlbums(), ["albums"]);
  const all = useLive((s) => s.listPhotos(), ["photos"]);
  const [filter, setFilter] = useState<Filter>("all");
  const [oldest, setOldest] = useState(true);
  const [person, setPerson] = useState<string>();
  const [dialog, setDialog] = useState<"edit" | "pick" | null>(null);
  const album = albums?.find((a) => a.id === id);
  const inside = useMemo(() => (album ? (album.photoIds.map((p) => all?.find((x) => x.id === p)).filter(Boolean) as Photo[]) : []), [album, all]);
  const names = useMemo(() => { const n = new Map<string, number>(); for (const p of inside) for (const who of p.people) n.set(who, (n.get(who) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1]); }, [inside]);
  const shown = useMemo(() => inside.filter((p) => (filter === "all" || (filter === "me" && p.people.includes(me.name)) || (filter === "favourites" && p.favouriteBy.includes(me.id)) || (filter === "unnamed" && p.people.length === 0)) && (!person || p.people.includes(person)))
    .sort((a, b) => (oldest ? (a.takenYear ?? 9999) - (b.takenYear ?? 9999) : (b.takenYear ?? 0) - (a.takenYear ?? 0))), [inside, filter, person, oldest, me.id, me.name]);

  if (albums === undefined || all === undefined) return <main id="main" style={{ padding: "var(--space-6) var(--gutter)", flex: 1 }}><div className="fpa-skel" style={{ height: 420 }} /></main>;
  if (!album) return <main id="main" style={{ padding: "var(--space-7) var(--gutter)", flex: 1 }}><Empty icon="album" title="Album not found"><p>It may have been deleted. Its photos are still in the library.</p><Link className="fpa-btn fpa-btn--ink" href="/albums"><Icon name="arrow-left" />All albums</Link></Empty></main>;

  const editable = rules.mayChange(album), cover = inside.find((p) => p.id === album.coverId) ?? inside[0];
  const years = inside.map((p) => p.takenYear).filter(Boolean) as number[];
  const span = years.length ? (Math.min(...years) === Math.max(...years) ? String(years[0]) : `${Math.min(...years)} to ${Math.max(...years)}`) : "Undated";
  const by = members.find((m) => m.id === album.createdBy);
  const take = (p: Photo) => ui.run(async () => { await store.removeFromAlbum(album.id, [p.id]); ui.toast(`"${p.title}" was taken out of the album. It is still in the library.`); }, "The photo was not removed");
  const mine = (p: Photo) => p.people.includes(me.name);
  const tagMe = (p: Photo) => ui.run(async () => { const on = !mine(p); await store.tagSelf(p.id, me.name, on); ui.toast(on ? `"${p.title}" is now on your profile` : `"${p.title}" was taken off your profile`); }, "Your name was not saved");
  const setCover = (p: Photo) => ui.run(async () => { await store.putAlbum({ ...album, coverId: p.id }); ui.toast("Cover changed"); }, "The cover was not changed");
  async function remove() {
    if (!(await ui.confirm({ title: `Delete "${album!.title}"?`, confirm: "Delete album", danger: true, body: <p style={{ margin: 0 }}>The album and its story are deleted. Its {plural(inside.length, "photo")} stay in the library and in any other album.</p> }))) return;
    const ok = await ui.run(async () => { await store.deleteAlbum(album!.id); await store.log(me.id, "deleted the album", album!.title); return true; }, "The album was not deleted");
    if (ok) { ui.toast("Album deleted"); router.push("/albums"); }
  }
  const chip = (f: Filter, label: string, icon: string) => <button className="fpa-chip" aria-pressed={filter === f} onClick={() => setFilter(f)}><Icon name={icon} className="fpa-icon--sm" />{label}</button>;

  return (
    <main id="main" style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <section style={{ display: "flex", flexWrap: "wrap", marginTop: "var(--space-4)", background: "var(--stage)" }}>
        <div className="fpa-pat fpa-pat--weave fpa-pat--on-dark" style={{ flex: "999 1 520px", minWidth: 0, backgroundColor: "var(--stage)", color: "var(--on-stage)", padding: "var(--space-5) var(--gutter) var(--space-6)", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: "var(--space-4)", minHeight: "var(--cover-h, 480px)" }}>
          <nav className="fpa-crumbs" aria-label="Where you are" style={{ color: "var(--on-stage)" }}><Link href="/" style={{ color: "var(--on-stage)" }}>Home</Link><Icon name="chevron-right" className="fpa-icon--sm" /><Link href="/albums" style={{ color: "var(--on-stage)" }}>Albums</Link><Icon name="chevron-right" className="fpa-icon--sm" /><span aria-current="page" style={{ color: "var(--sun)" }}>{album.title}</span></nav>
          <div style={{ marginTop: "auto" }}>
            <div className="fpa-overline" style={{ color: "var(--on-stage)" }}>Album, {span}{by ? `, started by ${by.name}` : ""}</div>
            <h1 className="fpa-shout" style={{ margin: "var(--space-2) 0 0", fontSize: "clamp(44px, 7.6cqi, 104px)", lineHeight: 0.92, letterSpacing: "-0.04em", color: "var(--sun)", overflowWrap: "anywhere" }}>{album.title}</h1>
          </div>
          {album.story ? <p style={{ margin: 0, maxWidth: 560, fontSize: 18, lineHeight: "28px", whiteSpace: "pre-line" }}>{album.story}</p> : editable ? <p style={{ margin: 0, opacity: 0.8 }}>No story yet. Use Edit to say what these photos are.</p> : null}
          <div className="fpa-row">
            <span style={{ fontWeight: 400 }}>{plural(inside.length, "photo")}, {plural(names.length, "person", "people")} named</span>
            <span className="fpa-spacer" />
            {inside.length ? <Link className="fpa-btn fpa-btn--accent" href={"/slideshows?album=" + album.id}><Icon name="play" />Play slideshow</Link> : null}
            {editable ? <button className="fpa-btn" onClick={() => setDialog("pick")}><Icon name="plus" />Add photos</button> : null}
            {editable ? <button className="fpa-btn fpa-btn--icon" aria-label="Edit album" title="Edit album" onClick={() => setDialog("edit")}><Icon name="edit" /></button> : null}
            {editable ? <button className="fpa-btn fpa-btn--icon" aria-label="Delete album" title="Delete album" onClick={remove}><Icon name="trash" /></button> : null}
          </div>
        </div>
        <div style={{ flex: "1 1 420px", minWidth: 0, minHeight: 280, display: "flex", borderLeft: "8px solid var(--stage)" }}>
          {cover ? <Link href={"/photos/" + cover.id} aria-label={"Open the cover photo, " + cover.title} style={{ display: "flex", flex: 1 }}><PhotoImage photo={cover} size="full" style={{ aspectRatio: "auto", height: "100%" }} /></Link> : <div aria-hidden="true" className="fpa-pat fpa-pat--fan" style={{ flex: 1, backgroundColor: "var(--hibiscus)", ["--pat" as string]: "var(--maroon)" }} />}
        </div>
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)", padding: "var(--space-5) var(--gutter) var(--space-6)" }}>
        {album.source === "drive" ? <FamilyAlbumBar /> : null}
        <div className="fpa-row">
          {chip("all", "All", "grid")}{chip("me", "Photos of me", "person")}{chip("favourites", "Favourites", "star")}{chip("unnamed", "Nobody named", "face")}
          {person ? <button className="fpa-chip" aria-pressed="true" onClick={() => setPerson(undefined)}><Icon name="person" className="fpa-icon--sm" />{person}<Icon name="close" className="fpa-icon--sm" /></button> : null}
          <span className="fpa-spacer" />
          <span role="status" style={{ fontSize: 13, color: "var(--ink-muted)" }}>{plural(shown.length, "photo")}</span>
          <button className="fpa-btn fpa-btn--sm" onClick={() => setOldest(!oldest)}><Icon name="sort" className="fpa-icon--sm" />{oldest ? "Oldest first" : "Newest first"}</button>
        </div>
        {inside.length === 0 ? <Empty icon="photo" title="This album is empty"><p>{editable ? "Choose photos from the library, or drop new ones into the box below." : "Nobody has added photos to it yet."}</p>{editable ? <button className="fpa-btn fpa-btn--ink" onClick={() => setDialog("pick")}><Icon name="plus" />Add photos</button> : null}</Empty>
        : shown.length === 0 ? <Empty icon="search" title="No photos match"><button className="fpa-btn" onClick={() => { setFilter("all"); setPerson(undefined); }}>Show the whole album</button></Empty> : (
          <div className="fpa-mosaic" style={{ ["--rowh" as string]: "132px", ["--rowh-m" as string]: "128px", ["--rowh-s" as string]: "150px" }}>
            {shown.map((p, i) => { const s = SPANS[i % SPANS.length]; return (
              <div key={p.id} className="fpa-tile" style={{ ["--c" as string]: s.c, ["--r" as string]: s.r, ["--cm" as string]: s.c > 4 ? 6 : 3, ["--rm" as string]: s.r > 2 ? 3 : 2, ["--cs" as string]: i % 5 === 0 ? 2 : 1, ["--rs" as string]: i % 5 === 0 ? 2 : 1 }}>
                <Link href={"/photos/" + p.id} aria-label={"Open " + p.title} style={{ display: "flex", flex: 1, minWidth: 0 }}><PhotoImage photo={p} style={{ aspectRatio: "auto", height: "100%" }} /></Link>
                <span className="fpa-tile__cap"><span style={{ minWidth: 0 }}><b>{p.title}</b><small>{placeYear(p)}</small></span></span>
                <button className="fpa-tile__me" aria-pressed={mine(p)} aria-label={mine(p) ? `You are in ${p.title}. Remove your name` : `That's me in ${p.title}`} onClick={() => tagMe(p)}><Icon name={mine(p) ? "check" : "person-add"} className="fpa-icon--sm" />{mine(p) ? "You're in this" : "That's me"}</button>
                {editable ? <span className="fpa-tile__tools">
                  {album.coverId !== p.id ? <button aria-label={`Make ${p.title} the cover`} title="Make cover" onClick={() => setCover(p)}><Icon name="star" className="fpa-icon--sm" /></button> : null}
                  <button aria-label={`Take ${p.title} out of the album`} title="Take out of album" onClick={() => take(p)}><Icon name="close" className="fpa-icon--sm" /></button>
                </span> : null}
              </div>
            ); })}
          </div>
        )}
      </section>

      {names.length ? (
        <section className="fpa-pat fpa-pat--lily fpa-pat--on-color" style={{ backgroundColor: "var(--mint)", color: "var(--on-mint)", padding: "var(--space-6) var(--gutter)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <div className="fpa-overline" style={{ color: "var(--on-mint)" }}>In these photos</div>
          <div className="fpa-row" style={{ gap: "var(--space-2)" }}>
            {names.map(([name, n]) => { const m = members.find((x) => x.name === name); return (
              <button key={name} className="fpa-pill" aria-pressed={person === name} style={{ font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer" }} onClick={() => setPerson(person === name ? undefined : name)}>
                {m ? <Avatar member={m} small /> : <span className="fpa-avatar fpa-avatar--sm">{initialsOf(name)}</span>}{name}<span className="fpa-muted" style={{ fontWeight: 400 }}>in {n}</span>
              </button>
            ); })}
            <Link className="fpa-btn fpa-btn--sm fpa-btn--ink" href="/tree"><Icon name="tree" className="fpa-icon--sm" />See them in the tree</Link>
          </div>
        </section>
      ) : null}
      {editable ? <Uploader albumId={album.id} albumTitle={album.title} /> : null}
      {dialog === "edit" ? <AlbumDialog album={album} albums={albums} onClose={() => setDialog(null)} /> : null}
      {dialog === "pick" ? <PhotoPicker album={album} photos={all} onClose={() => setDialog(null)} /> : null}
    </main>
  );
}
