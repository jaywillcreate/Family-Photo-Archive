"use client";
import { useState } from "react";
import Icon from "@/components/Icon";
import { Modal, useUi } from "@/components/ui/Feedback";
import type { Album, Photo } from "@/lib/data/types";
import { can as roleCan } from "@/lib/permissions";
import { PhotoImage, useArchive } from "./ArchiveProvider";
import { placeYear, plural } from "./parts";

const newId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

/** Editors and up organise any album; a Contributor only the albums they started. */
export function useAlbumRules() {
  const { me } = useArchive();
  return {
    mayCreate: roleCan(me.role, "folders.organise", { ownsTarget: true }),
    mayChange: (a: Album) => roleCan(me.role, "folders.organise", { ownsTarget: a.createdBy === me.id }),
  };
}

/** Starts an album (no `album`) or changes its title and story. `withPhotos` go in a new album straight away. */
export function AlbumDialog({ album, albums, withPhotos = [], onClose, onSaved }: { album?: Album; albums: Album[]; withPhotos?: string[]; onClose: () => void; onSaved?: (a: Album) => void }) {
  const { store, me } = useArchive();
  const ui = useUi();
  const [title, setTitle] = useState(album?.title ?? "");
  const [story, setStory] = useState(album?.story ?? "");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault(); if (busy) return;
    const t = title.trim().replace(/\s+/g, " ");
    if (!t) return setError("Give the album a title");
    if (albums.some((a) => a.id !== album?.id && a.title.toLowerCase() === t.toLowerCase())) return setError("Another album already has this title");
    setBusy(true);
    try {
      const next: Album = album ? { ...album, title: t, story: story.trim() || undefined } : { id: newId(), title: t, story: story.trim() || undefined, photoIds: withPhotos, coverId: withPhotos[0], createdBy: me.id, createdAt: Date.now() };
      await store.putAlbum(next);
      await store.log(me.id, album ? "updated the album" : "started the album", t);
      ui.toast(album ? "Album saved" : `"${t}" was started${withPhotos.length ? ` with ${plural(withPhotos.length, "photo")}` : ""}`);
      onSaved?.(next); onClose();
    } catch (err) { setError((err as Error)?.message || "The album was not saved. Try again."); } finally { setBusy(false); }
  }
  return (
    <Modal small title={album ? "Edit album" : "New album"} onClose={onClose} busy={busy} footer={<>
      <button type="button" className="fpa-btn" onClick={onClose} disabled={busy}>Cancel</button>
      <button type="submit" form="fpa-album-form" className="fpa-btn fpa-btn--ink" disabled={busy} aria-busy={busy}><Icon name={album ? "check" : "plus"} />{album ? "Save changes" : "Start album"}</button>
    </>}>
      <form id="fpa-album-form" className="fpa-dialog__body fpa-form" onSubmit={save} noValidate>
        <div className="fpa-field">
          <label htmlFor="al-title">Title<span className="fpa-required" aria-hidden="true"> *</span></label>
          <input id="al-title" className="fpa-input" value={title} maxLength={80} autoFocus onChange={(e) => { setTitle(e.target.value); setError(undefined); }} aria-invalid={error ? true : undefined} aria-describedby={error ? "al-err" : undefined} placeholder="Phagwah at Nani's" />
          {error ? <span id="al-err" className="fpa-hint fpa-hint--error" role="alert"><Icon name="alert" className="fpa-icon--sm" />{error}</span> : null}
        </div>
        <div className="fpa-field">
          <label htmlFor="al-story">The story</label>
          <textarea id="al-story" className="fpa-input" rows={3} maxLength={600} value={story} onChange={(e) => setStory(e.target.value)} placeholder="A sentence or two about what these photos are" />
        </div>
      </form>
    </Modal>
  );
}

/** Tick photos from the library to put in an album. */
export function PhotoPicker({ album, photos, onClose }: { album: Album; photos: Photo[]; onClose: () => void }) {
  const { store, me } = useArchive();
  const ui = useUi();
  const [picked, setPicked] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const outside = photos.filter((p) => !album.photoIds.includes(p.id));
  const term = q.trim().toLowerCase();
  const shown = term ? outside.filter((p) => [p.title, p.place, p.takenYear, ...p.people].join(" ").toLowerCase().includes(term)) : outside;
  async function add() {
    setBusy(true);
    const ok = await ui.run(async () => { await store.addToAlbum(album.id, picked); await store.log(me.id, `added ${plural(picked.length, "photo")} to`, album.title); return true; }, "The photos were not added");
    setBusy(false);
    if (ok) { ui.toast(`${plural(picked.length, "photo")} added to "${album.title}"`); onClose(); }
  }
  return (
    <Modal title={`Add photos to ${album.title}`} onClose={onClose} busy={busy} footer={<>
      <span style={{ marginRight: "auto", fontSize: 14 }} role="status">{plural(picked.length, "photo")} chosen</span>
      <button type="button" className="fpa-btn" onClick={onClose} disabled={busy}>Cancel</button>
      <button type="button" className="fpa-btn fpa-btn--ink" onClick={add} disabled={busy || picked.length === 0}><Icon name="plus" />Add to album</button>
    </>}>
      <div className="fpa-dialog__body">
        {outside.length === 0 ? <p style={{ margin: 0 }}>Every photo in the library is already in this album. Upload more from the box at the bottom of the album.</p> : (
          <>
            <div className="fpa-search"><label className="fpa-sr" htmlFor="pk-q">Search the library</label><Icon name="search" /><input id="pk-q" className="fpa-input" type="search" placeholder="Search names, places, years" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            {shown.length === 0 ? <p style={{ margin: 0 }}>No photos match.</p> : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))", gap: "var(--space-2)" }}>
                {shown.map((p) => { const on = picked.includes(p.id); return (
                  <label key={p.id} className="fpa-pick" data-on={on ? "true" : undefined}>
                    <input type="checkbox" className="fpa-sr" checked={on} onChange={() => setPicked((c) => (on ? c.filter((x) => x !== p.id) : [...c, p.id]))} />
                    <PhotoImage photo={p} alt="" style={{ aspectRatio: "1" }} />
                    <span className="fpa-pick__mark" aria-hidden="true"><Icon name="check" className="fpa-icon--sm" /></span>
                    <span className="fpa-pick__cap"><b>{p.title}</b>{placeYear(p)}</span>
                  </label>
                ); })}
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
