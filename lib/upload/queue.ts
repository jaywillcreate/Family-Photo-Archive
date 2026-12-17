import type { ArchiveStore, Photo } from "../data/types.ts";
import { ACCEPTED, MAX_BYTES, MAX_LABEL, exifYear, fingerprint, thumbnail, titleFromName } from "./prepare.ts";

export type UploadState = "waiting" | "preparing" | "uploading" | "done" | "duplicate" | "failed" | "cancelled";
export type UploadItem = { id: string; name: string; bytes: number; state: UploadState; sent: number; message?: string; photoId?: string; albumId?: string };

/**
 * Sends files a few at a time so a hundred scans do not open a hundred connections.
 * Each file is fingerprinted first; an exact copy already in the archive is skipped, not stored twice.
 */
export class UploadQueue {
  items: UploadItem[] = [];
  private files = new Map<string, File>();
  private aborts = new Map<string, AbortController>();
  private listeners = new Set<() => void>();
  private running = 0;
  /** Fingerprints being sent right now, so two copies dropped together are not both stored. */
  private inFlight = new Set<string>();
  constructor(private store: ArchiveStore, private who: () => { memberId: string; folder: string }, private concurrency = 3) {}

  subscribe(l: () => void) { this.listeners.add(l); return () => { this.listeners.delete(l); }; }
  private set(id: string, patch: Partial<UploadItem>) { this.items = this.items.map((i) => (i.id === id ? { ...i, ...patch } : i)); this.listeners.forEach((l) => l()); }

  /** `albumId` puts each photo in that album as it finishes, including a copy the archive already had. */
  add(files: Iterable<File>, albumId?: string) {
    for (const file of files) {
      const id = Math.random().toString(36).slice(2);
      const item: UploadItem = { id, name: file.name, bytes: file.size, state: "waiting", sent: 0, albumId };
      if (!ACCEPTED.includes(file.type) && !file.type.startsWith("video/")) { item.state = "failed"; item.message = "This file type is not supported. Use a photo or a video."; }
      else if (file.size === 0) { item.state = "failed"; item.message = "This file is empty"; }
      else if (file.size > MAX_BYTES) { item.state = "failed"; item.message = "Larger than " + MAX_LABEL; }
      else this.files.set(id, file);
      this.items = [item, ...this.items];
    }
    this.listeners.forEach((l) => l()); this.pump();
  }
  cancel(id: string) { this.aborts.get(id)?.abort(); if (this.files.delete(id)) this.set(id, { state: "cancelled" }); }
  retry(id: string, file?: File) { if (file) this.files.set(id, file); if (this.files.has(id)) { this.set(id, { state: "waiting", sent: 0, message: undefined }); this.pump(); } }
  /** Stops everything waiting or in flight and resolves once nothing more can be written to the store. */
  async cancelAll() {
    for (const i of this.items) if (i.state === "waiting" || i.state === "preparing" || i.state === "uploading") this.cancel(i.id);
    while (this.running > 0) await new Promise((r) => setTimeout(r, 50));
    this.items = []; this.files.clear(); this.listeners.forEach((l) => l());
  }
  get busy() { return this.running > 0 || this.items.some((i) => i.state === "waiting"); }
  /** Tries every failed upload again. Files refused for their type or size are not kept, so they stay failed. */
  retryFailed() { for (const i of this.items) if (i.state === "failed" && this.files.has(i.id)) this.retry(i.id); }
  canRetry(id: string) { return this.files.has(id); }
  clearFinished() {
    this.items = this.items.filter((i) => i.state === "waiting" || i.state === "preparing" || i.state === "uploading");
    for (const id of [...this.files.keys()]) if (!this.items.some((i) => i.id === id)) this.files.delete(id);
    this.listeners.forEach((l) => l());
  }

  private pump() {
    while (this.running < this.concurrency) {
      const next = this.items.findLast((i) => i.state === "waiting" && this.files.has(i.id));
      if (!next) return;
      this.running++; void this.run(next.id).finally(() => { this.running--; this.pump(); });
    }
  }
  private async run(id: string) {
    const file = this.files.get(id)!; const abort = new AbortController(); this.aborts.set(id, abort); let held = "";
    try {
      this.set(id, { state: "preparing" });
      const hash = await fingerprint(file);
      if (this.inFlight.has(hash)) { this.files.delete(id); return this.set(id, { state: "duplicate", message: "The same photo is already in this batch" }); }
      this.inFlight.add(hash); held = hash;
      const twin = await this.store.findByHash(hash);
      const albumId = this.items.find((i) => i.id === id)?.albumId;
      if (twin) {
        if (albumId) await this.store.addToAlbum(albumId, [twin.id]).catch(() => {});
        this.files.delete(id); return this.set(id, { state: "duplicate", message: `Already in the archive as "${twin.title}"${albumId ? ", now in this album" : ""}`, photoId: twin.id });
      }
      const [{ thumb, width, height }, takenYear] = await Promise.all([thumbnail(file), exifYear(file)]);
      const { memberId, folder } = this.who();
      // Cancelled while it was still being checked: stop before anything is sent or stored.
      if (abort.signal.aborted) throw new DOMException("Upload cancelled", "AbortError");
      this.set(id, { state: "uploading" });
      const photo: Photo = await this.store.addPhoto(
        { title: titleFromName(file.name), takenYear, folder, uploadedBy: memberId, bytes: file.size, width, height, hash, needsReview: true },
        file, thumb, (sent) => this.set(id, { sent }), abort.signal);
      if (albumId) await this.store.addToAlbum(albumId, [photo.id]).catch(() => {});
      await this.store.log(memberId, "uploaded", photo.title, photo.id);
      this.files.delete(id); this.set(id, { state: "done", sent: file.size, photoId: photo.id });
    } catch (e) {
      const cancelled = (e as Error)?.name === "AbortError";
      this.set(id, { state: cancelled ? "cancelled" : "failed", message: cancelled ? undefined : (e as Error)?.message || "Upload failed" });
    } finally { this.aborts.delete(id); if (held) this.inFlight.delete(held); }
  }
}
