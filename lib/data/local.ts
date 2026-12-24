import { sized } from "./familyAlbum.ts";
import type { Activity, Album, ArchiveStore, ChangeTable, Comment, Member, MemberPatch, NewMember, NewPhoto, Person, Photo, Presence } from "./types.ts";
import { MEMBERS, SEED_ALBUMS, SEED_PEOPLE, SEED_PHOTOS } from "./seed.ts";
import { initialsOf } from "./profile.ts";
import { keepSafe, sizeLabel, spaceLeft } from "../upload/space.ts";

const STORES = ["photos", "blobs", "comments", "activity", "members", "people", "albums", "meta"] as const;
type StoreName = (typeof STORES)[number];
const DB_NAME = "fpa-archive", DB_VERSION = 4;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("This browser has no storage for the archive"));
    let req: IDBOpenDBRequest;
    try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { return reject(e); }
    req.onupgradeneeded = () => {
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s);
    };
    req.onsuccess = () => {
      // Another tab opening a newer version must not be held up by this one.
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => reject(req.error ?? new Error("The archive could not be opened"));
    req.onblocked = () => reject(new Error("Close the other tabs showing the archive, then reload this one"));
  });
}
const done = <T,>(req: IDBRequest<T>) => new Promise<T>((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
const finished = (tx: IDBTransaction) => new Promise<void>((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error ?? new Error("The change was not saved")); });
const uid = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

/**
 * Keeps everything in this browser (IndexedDB) and syncs between tabs with BroadcastChannel.
 * It exists so the site can be used and tested with no account or network; it is not shared between people.
 */
export class LocalStore implements ArchiveStore {
  readonly kind = "local" as const;
  private db = open();
  private channel: BroadcastChannel | null = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(DB_NAME);
  private listeners = new Set<(t: ChangeTable) => void>();
  private presence = new Map<string, Presence>();
  private urls = new Map<string, string>();
  private seeded: Promise<void>;

  constructor() {
    if (this.channel) this.channel.onmessage = (e) => {
      if (e.data?.presence) this.presence.set(e.data.presence.memberId, e.data.presence);
      this.emit(e.data?.table ?? "presence", false);
    };
    this.seeded = this.seed();
    // If seeding fails the first read reports it; do not leave an unhandled rejection behind.
    this.seeded.catch(() => {});
  }
  /** Resolves once the browser database is open and the sample content is in place. Rejects if storage is blocked. */
  ready() { return this.seeded; }

  private async tx(store: StoreName, mode: IDBTransactionMode = "readonly") { return (await this.db).transaction(store, mode).objectStore(store); }
  private async write(stores: StoreName[], work: (get: (s: StoreName) => IDBObjectStore) => void) {
    const tx = (await this.db).transaction(stores, "readwrite");
    work((s) => tx.objectStore(s));
    await finished(tx);
  }
  /** Sample content goes in once. A flag, not an empty table, says so: deleting every photo must not bring the samples back. */
  private async seed() {
    const meta = await this.tx("meta");
    const [photosDone, membersDone, peopleDone, albumsDone] = await Promise.all([done(meta.get("seeded:photos")), done(meta.get("seeded:members")), done(meta.get("seeded:people")), done(meta.get("seeded:albums"))]);
    if (!albumsDone) await this.write(["albums", "meta"], (s) => { for (const a of SEED_ALBUMS) s("albums").put(a, a.id); s("meta").put(true, "seeded:albums"); });
    if (!peopleDone) await this.write(["people", "meta"], (s) => { for (const p of SEED_PEOPLE) s("people").put(p, p.id); s("meta").put(true, "seeded:people"); });
    if (!photosDone) {
      const had = await done((await this.tx("photos")).count());
      await this.write(["photos", "meta"], (s) => { if (had === 0) for (const p of SEED_PHOTOS) s("photos").put(p, p.id); s("meta").put(true, "seeded:photos"); });
    }
    if (!membersDone) {
      // Roles changed before profiles moved into the database were kept in localStorage; carry them over.
      let roles: Record<string, Member["role"]> = {};
      try { roles = JSON.parse(localStorage.getItem("fpa-roles") ?? "{}") ?? {}; } catch {}
      await this.write(["members", "meta"], (s) => {
        MEMBERS.forEach((m, i) => s("members").put({ ...m, role: roles[m.id] ?? m.role, joinedAt: Date.UTC(2024, 2, 1) + i * 86_400_000 }, m.id));
        s("meta").put(true, "seeded:members");
      });
    }
  }
  private emit(table: ChangeTable, broadcast = true) {
    for (const l of this.listeners) { try { l(table); } catch {} }
    if (broadcast) { try { this.channel?.postMessage({ table }); } catch {} }
  }

  async listMembers(): Promise<Member[]> {
    await this.seeded;
    return ((await done((await this.tx("members")).getAll())) as Member[]).sort((a, b) => (a.joinedAt ?? 0) - (b.joinedAt ?? 0) || a.name.localeCompare(b.name));
  }
  private async getMember(id: string) { await this.seeded; return (await done((await this.tx("members")).get(id))) as Member | undefined; }
  async setRole(memberId: string, role: Member["role"]) {
    const cur = await this.getMember(memberId); if (!cur) throw new Error("That profile no longer exists");
    await this.write(["members"], (s) => s("members").put({ ...cur, role }, memberId)); this.emit("members");
  }
  async addMember(profile: NewMember) {
    await this.seeded;
    const member: Member = { ...profile, name: profile.name.trim(), id: uid(), initials: initialsOf(profile.name), joinedAt: Date.now() };
    await this.write(["members"], (s) => s("members").put(member, member.id)); this.emit("members");
    return member;
  }
  async updateMember(memberId: string, patch: MemberPatch) {
    const cur = await this.getMember(memberId); if (!cur) throw new Error("That profile no longer exists");
    const next: Member = { ...cur, ...patch, id: cur.id, role: cur.role };
    if (patch.name !== undefined) next.initials = initialsOf(next.name);
    await this.write(["members"], (s) => s("members").put(next, memberId)); this.emit("members");
  }
  async removeMember(memberId: string) {
    await this.seeded;
    await this.write(["members"], (s) => s("members").delete(memberId));
    this.presence.delete(memberId); this.emit("members");
  }

  async listPeople() { await this.seeded; return ((await done((await this.tx("people")).getAll())) as Person[]).sort((a, b) => (a.born ?? 9999) - (b.born ?? 9999) || a.name.localeCompare(b.name)); }
  async putPeople(people: Person[]) { await this.seeded; await this.write(["people"], (s) => { for (const p of people) s("people").put(p, p.id); }); this.emit("people"); }
  async deletePerson(id: string, relinked: Person[]) { await this.write(["people"], (s) => { s("people").delete(id); for (const p of relinked) s("people").put(p, p.id); }); this.emit("people"); }

  async listAlbums() { await this.seeded; return ((await done((await this.tx("albums")).getAll())) as Album[]).sort((a, b) => a.createdAt - b.createdAt); }
  async putAlbum(album: Album) { await this.seeded; await this.write(["albums"], (s) => s("albums").put(album, album.id)); this.emit("albums"); }
  async deleteAlbum(id: string) { await this.write(["albums"], (s) => s("albums").delete(id)); this.emit("albums"); }
  /** Read and write inside one transaction, so two changes to the same album queue up instead of overwriting. */
  private async editAlbum(albumId: string, change: (a: Album) => Album) {
    let missing = false;
    await this.write(["albums"], (s) => { const get = s("albums").get(albumId); get.onsuccess = () => { if (get.result) s("albums").put(change(get.result as Album), albumId); else missing = true; }; });
    if (missing) throw new Error("That album no longer exists");
    this.emit("albums");
  }
  addToAlbum(albumId: string, photoIds: string[]) { return this.editAlbum(albumId, (a) => ({ ...a, photoIds: [...a.photoIds, ...photoIds.filter((p) => !a.photoIds.includes(p))], coverId: a.coverId ?? photoIds[0] })); }
  removeFromAlbum(albumId: string, photoIds: string[]) { return this.editAlbum(albumId, (a) => { const left = a.photoIds.filter((p) => !photoIds.includes(p)); return { ...a, photoIds: left, coverId: a.coverId && photoIds.includes(a.coverId) ? left[0] : a.coverId }; }); }

  async listPhotos() { await this.seeded; return (await done((await this.tx("photos")).getAll()) as Photo[]).sort((a, b) => b.createdAt - a.createdAt); }
  async getPhoto(id: string) { await this.seeded; return (await done((await this.tx("photos")).get(id))) as Photo | undefined; }
  async findByHash(hash: string) { return (await this.listPhotos()).find((p) => p.hash === hash); }
  async addPhoto(meta: NewPhoto, original: Blob, thumb: Blob, onProgress?: (sent: number, total: number) => void, signal?: AbortSignal) {
    const photo: Photo = { ...meta, id: uid(), createdAt: Date.now(), favouriteBy: [], people: [] };
    // Nothing travels over a network here, so report progress in a few steps to exercise the same UI path.
    for (let i = 1; i <= 4; i++) {
      if (signal?.aborted) throw new DOMException("Upload cancelled", "AbortError");
      await new Promise((r) => setTimeout(r, 60));
      onProgress?.((original.size * i) / 4, original.size);
    }
    // Say so before writing, not halfway through, when the browser has no room for the file.
    const room = await spaceLeft();
    if (room !== undefined && original.size + thumb.size > room) throw new Error(`This browser has ${sizeLabel(room)} free and the file needs ${sizeLabel(original.size)}. Free some space in Settings, or use the shared archive.`);
    void keepSafe(); // ask the browser not to clear the archive on its own; harmless if it says no
    try {
      // One transaction: the record never exists without its picture, or the picture without its record.
      await this.write(["blobs", "photos"], (s) => { s("blobs").put(original, photo.id + ":full"); s("blobs").put(thumb, photo.id + ":thumb"); s("photos").put(photo, photo.id); });
    } catch (e) {
      if ((e as Error)?.name === "QuotaExceededError") throw new Error("This browser is out of space for photos");
      throw e;
    }
    this.emit("photos");
    return photo;
  }
  async updatePhoto(id: string, patch: Partial<Photo>) {
    const cur = await this.getPhoto(id); if (!cur) throw new Error("That photo no longer exists");
    await this.write(["photos"], (s) => s("photos").put({ ...cur, ...patch, id }, id));
    this.emit("photos");
  }
  async renameInPhotos(oldName: string, newName: string) {
    if (oldName === newName) return;
    const hit = (await this.listPhotos()).filter((p) => p.people.includes(oldName));
    if (!hit.length) return;
    await this.write(["photos"], (s) => { for (const p of hit) s("photos").put({ ...p, people: [...new Set(p.people.map((n) => (n === oldName ? newName : n)))] }, p.id); });
    this.emit("photos");
  }
  async deletePhoto(id: string) {
    const comments = ((await done((await this.tx("comments")).getAll())) as Comment[]).filter((c) => c.photoId === id);
    const albums = (await this.listAlbums()).filter((a) => a.photoIds.includes(id));
    await this.write(["photos", "blobs", "comments", "albums"], (s) => {
      s("photos").delete(id); s("blobs").delete(id + ":full"); s("blobs").delete(id + ":thumb");
      for (const c of comments) s("comments").delete(c.id);
      for (const a of albums) { const left = a.photoIds.filter((p) => p !== id); s("albums").put({ ...a, photoIds: left, coverId: a.coverId === id ? left[0] : a.coverId }, a.id); }
    });
    if (albums.length) this.emit("albums");
    for (const size of ["full", "thumb"]) { const url = this.urls.get(id + ":" + size); if (url) { URL.revokeObjectURL(url); this.urls.delete(id + ":" + size); } }
    this.emit("photos"); if (comments.length) this.emit("comments");
  }
  async linkPhoto(meta: NewPhoto, src: string) {
    await this.seeded;
    const photo: Photo = { ...meta, id: uid(), createdAt: Date.now(), favouriteBy: [], people: [], src };
    await this.write(["photos"], (st) => st("photos").put(photo, photo.id));
    this.emit("photos");
    return photo;
  }
  async tagSelf(photoId: string, name: string, on: boolean) {
    const cur = await this.getPhoto(photoId); if (!cur) return;
    const people = on ? [...new Set([...cur.people, name])] : cur.people.filter((p) => p !== name);
    await this.write(["photos"], (st) => st("photos").put({ ...cur, people }, photoId));
    this.emit("photos");
  }
  async photoUrl(photo: Photo, size: "thumb" | "full") {
    if (photo.src) return sized(photo.src, size);
    const key = photo.id + ":" + size;
    const hit = this.urls.get(key); if (hit) return hit;
    const blob = (await done((await this.tx("blobs")).get(key))) as Blob | undefined;
    if (!blob) return "";
    const url = URL.createObjectURL(blob); this.urls.set(key, url); return url;
  }
  async listComments(photoId: string) { return ((await done((await this.tx("comments")).getAll())) as Comment[]).filter((c) => c.photoId === photoId).sort((a, b) => a.createdAt - b.createdAt); }
  async addComment(photoId: string, authorId: string, body: string) {
    const c: Comment = { id: uid(), photoId, authorId, body, createdAt: Date.now() };
    await this.write(["comments"], (s) => s("comments").put(c, c.id)); this.emit("comments");
  }
  async deleteComment(commentId: string) { await this.write(["comments"], (s) => s("comments").delete(commentId)); this.emit("comments"); }
  async listActivity(limit = 50) { await this.seeded; return ((await done((await this.tx("activity")).getAll())) as Activity[]).sort((a, b) => b.createdAt - a.createdAt).slice(0, limit); }
  async log(actorId: string, verb: string, detail: string, photoId?: string) {
    const a: Activity = { id: uid(), actorId, verb, detail, photoId, createdAt: Date.now() };
    // The log is a courtesy. A failure to write it must never undo or hide the action it describes.
    try { await this.write(["activity"], (s) => s("activity").put(a, a.id)); this.emit("activity"); } catch {}
  }
  subscribe(listener: (t: ChangeTable) => void) { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; }
  announce(memberId: string, where: string) { try { this.channel?.postMessage({ table: "presence", presence: { memberId, where, at: Date.now() } }); } catch {} }
  others(where: string, selfId: string) { const now = Date.now(); return [...this.presence.values()].filter((p) => p.where === where && p.memberId !== selfId && now - p.at < 8000); }

  /** Everything except the picture files, for a backup the person can keep. */
  async exportData() {
    const [members, people, albums, photos, comments, activity] = await Promise.all([
      this.listMembers(), this.listPeople(), this.listAlbums(), this.listPhotos(), done((await this.tx("comments")).getAll()) as Promise<Comment[]>, this.listActivity(10_000),
    ]);
    return { exportedAt: new Date().toISOString(), members, people, albums, photos, comments, activity };
  }
  /** Clears this browser's copy and puts the sample content back. */
  async reset() {
    await this.seeded.catch(() => {});
    await this.write([...STORES], (s) => { for (const name of STORES) s(name).clear(); });
    for (const url of this.urls.values()) URL.revokeObjectURL(url);
    this.urls.clear(); this.presence.clear();
    try { localStorage.removeItem("fpa-roles"); } catch {}
    this.seeded = this.seed(); await this.seeded;
    for (const t of ["members", "people", "albums", "photos", "comments", "activity"] as const) this.emit(t);
  }
}
