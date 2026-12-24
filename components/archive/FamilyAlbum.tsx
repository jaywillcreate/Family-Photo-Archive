"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { can as roleCan } from "@/lib/permissions";
import { FAMILY_ALBUM_FOLDER, FAMILY_ALBUM_STORY, FAMILY_ALBUM_TITLE, driveIdOf, isLinked, linkedHash, linkedSrc, looksBlank, planSync, titleOf, type RemoteListing } from "@/lib/data/familyAlbum";
import type { ArchiveStore, Member } from "@/lib/data/types";
import AlbumView from "./AlbumView";
import { useArchive, useLive } from "./ArchiveProvider";
import { Empty, plural } from "./parts";

export type SyncState = { phase: "idle" | "checking" | "adding" | "done" | "unavailable" | "watching"; added: number; total: number; blank?: number; message?: string };
const newId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

/** A member whose role can add photos and start albums may bring Drive pictures in; everyone else just sees them. */
export const maySync = (me: Member) => roleCan(me.role, "photos.upload") && roleCan(me.role, "folders.organise", { ownsTarget: true });

// One sync at a time per tab, and no more than one a minute unless asked, however many screens mount the hook.
let running: Promise<SyncState> | null = null;
let lastRun = 0;
let lastResult: SyncState = { phase: "idle", added: 0, total: 0 };

const readSet = (key: string) => { try { return new Set<string>(JSON.parse(localStorage.getItem(key) ?? "[]")); } catch { return new Set<string>(); } };
const writeSet = (key: string, set: Set<string>) => { try { localStorage.setItem(key, JSON.stringify([...set])); } catch {} };

/** Average brightness and spread of a Drive picture, from a small copy. Null if it will not load. */
function measure(driveId: string): Promise<[number, number] | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement("canvas"); c.width = 32; c.height = 32;
        const x = c.getContext("2d")!; x.drawImage(img, 0, 0, 32, 32);
        const d = x.getImageData(0, 0, 32, 32).data; let s = 0, s2 = 0;
        for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; s += l; s2 += l * l; }
        const n = d.length / 4, mean = s / n;
        resolve([mean, Math.sqrt(Math.max(0, s2 / n - mean * mean))]);
      } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = linkedSrc(driveId) + "?w=320";
  });
}

/** Finds the empty pages among the scans. Each picture is looked at once per browser and the answer remembered. */
async function findBlank(ids: string[]): Promise<Set<string>> {
  const blank = readSet("fpa-drive-blank-v2"), checked = readSet("fpa-drive-checked-v2");
  const todo = ids.filter((id) => !checked.has(id));
  for (let i = 0; i < todo.length; i += 6) {
    const batch = todo.slice(i, i + 6), results = await Promise.all(batch.map(measure));
    batch.forEach((id, k) => { const r = results[k]; if (!r) return; checked.add(id); if (looksBlank(r[0], r[1])) blank.add(id); });
  }
  if (todo.length) { writeSet("fpa-drive-blank-v2", blank); writeSet("fpa-drive-checked-v2", checked); }
  return blank;
}

async function sync(store: ArchiveStore, me: Member, fresh: boolean, onStep: (s: SyncState) => void): Promise<SyncState> {
  onStep({ phase: "checking", added: 0, total: 0 });
  const res = await fetch("/api/family-album" + (fresh ? "?fresh=1" : ""), { cache: "no-store" });
  const body = (await res.json().catch(() => ({}))) as Partial<RemoteListing> & { error?: string };
  if (!res.ok || !body.photos) return { phase: "unavailable", added: 0, total: 0, message: body.error ?? "The Drive folder could not be read." };
  const remote = body.photos;
  const work = async (): Promise<SyncState> => {
    const blank = await findBlank(remote.map((r) => r.id));
    const [photos, albums] = await Promise.all([store.listPhotos(), store.listAlbums()]);
    let album = albums.find((a) => a.source === "drive");
    // Empty pages brought in before they were recognised are taken out again, unless someone has already used them.
    for (const p of photos.filter((x) => isLinked(x) && blank.has(driveIdOf(x)))) {
      if (p.people.length || p.story || p.favouriteBy.length || (await store.listComments(p.id)).length) continue;
      if (roleCan(me.role, "photos.delete", { ownsTarget: p.uploadedBy === me.id })) await store.deletePhoto(p.id);
      else if (album?.photoIds.includes(p.id)) await store.removeFromAlbum(album.id, [p.id]);
    }
    if (album) album = (await store.listAlbums()).find((a) => a.id === album!.id);
    const plan = planSync(remote, await store.listPhotos(), album, blank);
    const made: string[] = [];
    for (const [i, r] of plan.toLink.entries()) {
      if (i % 10 === 0) onStep({ phase: "adding", added: i, total: plan.toLink.length });
      const p = await store.linkPhoto({ title: titleOf(r.name), takenYear: r.year, folder: FAMILY_ALBUM_FOLDER, uploadedBy: me.id, bytes: r.bytes ?? 0, width: r.width ?? 0, height: r.height ?? 0, hash: linkedHash(r.id), needsReview: true }, linkedSrc(r.id));
      made.push(p.id);
    }
    const ids = [...plan.toAdd, ...made];
    if (!album) {
      if (ids.length === 0) return { phase: "done", added: 0, total: 0, blank: blank.size };
      album = { id: newId(), title: FAMILY_ALBUM_TITLE, story: FAMILY_ALBUM_STORY, photoIds: ids, coverId: ids[0], createdBy: me.id, createdAt: Date.now(), source: "drive" };
      await store.putAlbum(album);
    } else if (ids.length) await store.addToAlbum(album.id, ids);
    if (made.length) await store.log(me.id, "brought in from Google Drive:", plural(made.length, "photo"));
    return { phase: "done", added: made.length, total: remote.length, blank: remote.filter((r) => blank.has(r.id)).length };
  };
  // Two tabs opening at once must not both add the same pictures.
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  return locks ? ((await locks.request("fpa-family-album", work)) as SyncState) : work();
}

/**
 * Keeps the Family Album in step with the Drive folder. Mount it on any screen that shows albums:
 * it checks once on arrival (at most once a minute) and again when `refresh` is called.
 */
export function useFamilyAlbumSync(auto = true) {
  const { store, me } = useArchive();
  const allowed = maySync(me);
  const [state, setState] = useState<SyncState>(allowed ? lastResult : { phase: "watching", added: 0, total: 0 });
  const run = useCallback((fresh: boolean) => {
    if (!allowed) return;
    running ??= sync(store, me, fresh, setState)
      .catch((e): SyncState => ({ phase: "unavailable", added: 0, total: 0, message: e instanceof Error && e.message ? e.message : "The Drive folder could not be read." }))
      .then((s) => { lastRun = Date.now(); lastResult = s; return s; })
      .finally(() => { running = null; });
    void running.then(setState);
  }, [allowed, store, me]);
  useEffect(() => { if (auto && allowed && (running || Date.now() - lastRun > 60_000)) run(false); }, [auto, allowed, run]);
  return { state, allowed, refresh: () => run(true) };
}

/** The strip at the top of the Family Album: where the photos come from and how to get new ones. */
export function FamilyAlbumBar() {
  const { state, allowed, refresh } = useFamilyAlbumSync();
  const busy = state.phase === "checking" || state.phase === "adding";
  const line = state.phase === "checking" ? "Checking the Drive folder for new photos"
    : state.phase === "adding" ? `Adding ${state.added} of ${state.total} new photos`
    : state.phase === "unavailable" ? state.message
    : state.phase === "done" && state.added ? `${plural(state.added, "new photo")} added from Google Drive`
    : "These photos come from the family's Google Drive folder. New scans dropped there appear here." + (state.blank ? ` ${plural(state.blank, "blank page")} left out.` : "");
  return (
    <div className="fpa-drivebar" role="status" data-state={state.phase === "unavailable" ? "error" : undefined}>
      <Icon name={state.phase === "unavailable" ? "alert" : "folder-shared"} />
      <span style={{ flex: "1 1 240px", minWidth: 0 }}>{line}</span>
      {allowed ? <button className="fpa-btn fpa-btn--sm" disabled={busy} onClick={refresh}><Icon name="restore" className="fpa-icon--sm" />{busy ? "Checking" : "Check for new photos"}</button> : null}
    </div>
  );
}

/** Runs the sync without showing anything, for the albums list. */
export function FamilyAlbumAuto() { useFamilyAlbumSync(); return null; }

/** /albums/family-album: the Drive album wherever it lives, or a plain account of why it is not there yet. */
export default function FamilyAlbumPage() {
  const albums = useLive((s) => s.listAlbums(), ["albums"]);
  const album = albums?.find((a) => a.source === "drive");
  if (album) return <AlbumView id={album.id} />;
  return <FamilyAlbumWaiting loading={albums === undefined} />;
}
function FamilyAlbumWaiting({ loading }: { loading: boolean }) {
  const { state, allowed, refresh } = useFamilyAlbumSync();
  const busy = loading || state.phase === "checking" || state.phase === "adding" || state.phase === "idle";
  return (
    <main id="main" style={{ padding: "var(--space-7) var(--gutter)", flex: 1 }}>
      {busy && allowed ? <div role="status"><div className="fpa-skel" style={{ height: 320 }} /><p style={{ textAlign: "center" }}>{state.phase === "adding" ? `Adding ${state.added} of ${state.total} photos from Google Drive` : "Opening the family's Google Drive folder"}</p></div> : (
        <Empty icon="folder-shared" title={state.phase === "unavailable" ? "The Drive folder could not be read" : "The Family Album is not here yet"}>
          <p>{state.phase === "unavailable" ? state.message : allowed ? "The Drive folder has no photos in it yet." : "It appears once an Owner, Admin, Editor or Contributor has opened the albums page."}</p>
          <div className="fpa-row" style={{ justifyContent: "center" }}>
            {allowed ? <button className="fpa-btn fpa-btn--ink" onClick={refresh}><Icon name="restore" />Try again</button> : null}
            <Link className="fpa-btn" href="/albums"><Icon name="album" />All albums</Link>
          </div>
        </Empty>
      )}
    </main>
  );
}
