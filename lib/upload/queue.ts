import type { ArchiveStore, Photo } from "../data/types.ts";
import { ACCEPTED, MAX_BYTES, exifYear, sha256, thumbnail, titleFromName } from "./prepare.ts";

export type UploadState = "waiting" | "preparing" | "uploading" | "done" | "duplicate" | "failed" | "cancelled";
export type UploadItem = { id: string; name: string; bytes: number; state: UploadState; sent: number; message?: string; photoId?: string };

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

  add(files: Iterable<File>) {
    for (const file of files) {
      const id = Math.random().toString(36).slice(2);
      const item: UploadItem = { id, name: file.name, bytes: file.size, state: "waiting", sent: 0 };
      if (!ACCEPTED.includes(file.type) && !file.type.startsWith("video/")) { item.state = "failed"; item.message = "This file type is not supported"; }
      else if (file.size > MAX_BYTES) { item.state = "failed"; item.message = "Larger than 2 GB"; }
      else this.files.set(id, file);
      this.items = [item, ...this.items];
    }
    this.listeners.forEach((l) => l()); this.pump();
  }
  cancel(id: string) { this.aborts.get(id)?.abort(); if (this.files.delete(id)) this.set(id, { state: "cancelled" }); }
  retry(id: string, file?: File) { if (file) this.files.set(id, file); if (this.files.has(id)) { this.set(id, { state: "waiting", sent: 0, message: undefined }); this.pump(); } }
  clearFinished() { this.items = this.items.filter((i) => i.state === "waiting" || i.state === "preparing" || i.state === "uploading"); this.listeners.forEach((l) => l()); }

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
      const hash = await sha256(file);
      if (this.inFlight.has(hash)) { this.files.delete(id); return this.set(id, { state: "duplicate", message: "The same photo is already in this batch" }); }
      this.inFlight.add(hash); held = hash;
      const twin = await this.store.findByHash(hash);
      if (twin) { this.files.delete(id); return this.set(id, { state: "duplicate", message: `Already in the archive as "${twin.title}"`, photoId: twin.id }); }
      const [{ thumb, width, height }, takenYear] = await Promise.all([thumbnail(file), exifYear(file)]);
      const { memberId, folder } = this.who();
      this.set(id, { state: "uploading" });
      const photo: Photo = await this.store.addPhoto(
        { title: titleFromName(file.name), takenYear, folder, uploadedBy: memberId, bytes: file.size, width, height, hash, needsReview: true },
        file, thumb, (sent) => this.set(id, { sent }), abort.signal);
      await this.store.log(memberId, "uploaded", photo.title, photo.id);
      this.files.delete(id); this.set(id, { state: "done", sent: file.size, photoId: photo.id });
    } catch (e) {
      const cancelled = (e as Error)?.name === "AbortError";
      this.set(id, { state: cancelled ? "cancelled" : "failed", message: cancelled ? undefined : (e as Error)?.message || "Upload failed" });
    } finally { this.aborts.delete(id); if (held) this.inFlight.delete(held); }
  }
}
