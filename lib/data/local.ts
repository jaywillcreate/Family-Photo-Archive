import type { Activity, ArchiveStore, ChangeTable, Comment, Member, NewPhoto, Photo, Presence } from "./types.ts";
import { MEMBERS, SEED_PHOTOS } from "./seed.ts";

const STORES = ["photos", "blobs", "comments", "activity"] as const;
type StoreName = (typeof STORES)[number];

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("fpa-archive", 1);
    req.onupgradeneeded = () => {
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
const done = <T,>(req: IDBRequest<T>) => new Promise<T>((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

/**
 * Keeps everything in this browser (IndexedDB) and syncs between tabs with BroadcastChannel.
 * It exists so the site can be used and tested with no account or network; it is not shared between people.
 */
export class LocalStore implements ArchiveStore {
  readonly kind = "local" as const;
  private db = open();
  private channel = new BroadcastChannel("fpa-archive");
  private listeners = new Set<(t: ChangeTable) => void>();
  private presence = new Map<string, Presence>();
  private urls = new Map<string, string>();
  private seeded: Promise<void>;

  constructor() {
    this.channel.onmessage = (e) => {
      if (e.data?.presence) this.presence.set(e.data.presence.memberId, e.data.presence);
      this.emit(e.data?.table ?? "presence", false);
    };
    this.seeded = this.seed();
  }
  private async tx(store: StoreName, mode: IDBTransactionMode = "readonly") { return (await this.db).transaction(store, mode).objectStore(store); }
  private async seed() {
    const s = await this.tx("photos");
    if ((await done(s.count())) > 0) return;
    const w = await this.tx("photos", "readwrite");
    for (const p of SEED_PHOTOS) w.put(p, p.id);
    await done(w.count());
  }
  private emit(table: ChangeTable, broadcast = true) {
    for (const l of this.listeners) l(table);
    if (broadcast) this.channel.postMessage({ table });
  }
  async listMembers(): Promise<Member[]> {
    try { const saved = JSON.parse(localStorage.getItem("fpa-roles") ?? "{}"); return MEMBERS.map((m) => ({ ...m, role: saved[m.id] ?? m.role })); } catch { return MEMBERS; }
  }
  async setRole(memberId: string, role: Member["role"]) {
    const saved = JSON.parse(localStorage.getItem("fpa-roles") ?? "{}"); saved[memberId] = role;
    localStorage.setItem("fpa-roles", JSON.stringify(saved)); this.emit("members");
  }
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
    const blobs = await this.tx("blobs", "readwrite");
    blobs.put(original, photo.id + ":full"); blobs.put(thumb, photo.id + ":thumb");
    await done(blobs.count());
    await done((await this.tx("photos", "readwrite")).put(photo, photo.id));
    this.emit("photos");
    return photo;
  }
  async updatePhoto(id: string, patch: Partial<Photo>) {
    const cur = await this.getPhoto(id); if (!cur) return;
    await done((await this.tx("photos", "readwrite")).put({ ...cur, ...patch, id }, id));
    this.emit("photos");
  }
  async deletePhoto(id: string) {
    await done((await this.tx("photos", "readwrite")).delete(id));
    const blobs = await this.tx("blobs", "readwrite"); blobs.delete(id + ":full"); blobs.delete(id + ":thumb");
    this.emit("photos");
  }
  async photoUrl(photo: Photo, size: "thumb" | "full") {
    if (photo.src) return photo.src;
    const key = photo.id + ":" + size;
    const hit = this.urls.get(key); if (hit) return hit;
    const blob = (await done((await this.tx("blobs")).get(key))) as Blob | undefined;
    if (!blob) return "";
    const url = URL.createObjectURL(blob); this.urls.set(key, url); return url;
  }
  async listComments(photoId: string) { return ((await done((await this.tx("comments")).getAll())) as Comment[]).filter((c) => c.photoId === photoId).sort((a, b) => a.createdAt - b.createdAt); }
  async addComment(photoId: string, authorId: string, body: string) {
    const c: Comment = { id: uid(), photoId, authorId, body, createdAt: Date.now() };
    await done((await this.tx("comments", "readwrite")).put(c, c.id)); this.emit("comments");
  }
  async listActivity(limit = 50) { return ((await done((await this.tx("activity")).getAll())) as Activity[]).sort((a, b) => b.createdAt - a.createdAt).slice(0, limit); }
  async log(actorId: string, verb: string, detail: string, photoId?: string) {
    const a: Activity = { id: uid(), actorId, verb, detail, photoId, createdAt: Date.now() };
    await done((await this.tx("activity", "readwrite")).put(a, a.id)); this.emit("activity");
  }
  subscribe(listener: (t: ChangeTable) => void) { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; }
  announce(memberId: string, where: string) { this.channel.postMessage({ table: "presence", presence: { memberId, where, at: Date.now() } }); }
  others(where: string, selfId: string) { const now = Date.now(); return [...this.presence.values()].filter((p) => p.where === where && p.memberId !== selfId && now - p.at < 8000); }
}
