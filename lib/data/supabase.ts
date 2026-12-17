import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import * as tus from "tus-js-client";
import type { Activity, ArchiveStore, ChangeTable, Comment, Member, NewPhoto, Photo, Presence } from "./types.ts";

const BUCKET = "photos";
type Row = Record<string, any>;
const toPhoto = (r: Row): Photo => ({
  id: r.id, title: r.title ?? "Untitled", story: r.story ?? undefined, takenYear: r.taken_year ?? undefined, place: r.place ?? undefined,
  folder: r.folder_name ?? "", uploadedBy: r.uploaded_by, createdAt: Date.parse(r.created_at), bytes: r.bytes ?? 0, width: r.width ?? 0, height: r.height ?? 0,
  hash: r.content_hash, needsReview: r.needs_review, favouriteBy: r.favourite_by ?? [], people: r.people ?? [],
});

/**
 * The shared backend. NOT YET RUN against a live project: it compiles and follows the documented
 * Supabase APIs, but needs a project, the two migrations and sign-in before it can be trusted.
 *
 * Uploads go straight from the browser to storage with the TUS resumable protocol in 6 MB chunks,
 * so a dropped connection resumes instead of restarting and the web server never carries photo bytes.
 */
export class SupabaseStore implements ArchiveStore {
  readonly kind = "supabase" as const;
  private client: SupabaseClient;
  private listeners = new Set<(t: ChangeTable) => void>();
  private room: RealtimeChannel;
  private presence: Presence[] = [];

  constructor(private url: string, anonKey: string, private familyId: string) {
    this.client = createClient(url, anonKey);
    const emit = (t: ChangeTable) => () => this.listeners.forEach((l) => l(t));
    this.room = this.client.channel("family:" + familyId)
      .on("postgres_changes", { event: "*", schema: "public", table: "photos", filter: `family_id=eq.${familyId}` }, emit("photos"))
      .on("postgres_changes", { event: "*", schema: "public", table: "comments", filter: `family_id=eq.${familyId}` }, emit("comments"))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "activity", filter: `family_id=eq.${familyId}` }, emit("activity"))
      .on("presence", { event: "sync" }, () => {
        this.presence = Object.values(this.room.presenceState()).flat().map((p: any) => ({ memberId: p.memberId, where: p.where, at: Date.now() }));
        emit("presence")();
      })
      .subscribe();
  }
  async listMembers(): Promise<Member[]> {
    const { data, error } = await this.client.from("members").select("id, display_name, role, branch").eq("family_id", this.familyId);
    if (error) throw error;
    return (data ?? []).map((m) => ({ id: m.id, name: m.display_name, role: m.role, branch: m.branch ?? undefined, initials: m.display_name.split(/\s+/).map((w: string) => w[0]).join("").slice(0, 2).toUpperCase() }));
  }
  async setRole(memberId: string, role: Member["role"]) {
    const { error } = await this.client.from("members").update({ role }).eq("id", memberId); if (error) throw error;
    this.listeners.forEach((l) => l("members"));
  }
  async listPhotos() {
    const { data, error } = await this.client.from("photos").select("*").eq("family_id", this.familyId).order("created_at", { ascending: false });
    if (error) throw error; return (data ?? []).map(toPhoto);
  }
  async getPhoto(id: string) { const { data } = await this.client.from("photos").select("*").eq("id", id).maybeSingle(); return data ? toPhoto(data) : undefined; }
  async findByHash(hash: string) { const { data } = await this.client.from("photos").select("*").eq("family_id", this.familyId).eq("content_hash", hash).maybeSingle(); return data ? toPhoto(data) : undefined; }

  private async send(path: string, blob: Blob, onProgress?: (sent: number, total: number) => void, signal?: AbortSignal) {
    const { data: { session } } = await this.client.auth.getSession();
    if (!session) throw new Error("Sign in to upload");
    const host = new URL(this.url).hostname.replace(".supabase.co", ".storage.supabase.co"); // direct storage hostname
    await new Promise<void>((resolve, reject) => {
      const upload = new tus.Upload(blob, {
        endpoint: `https://${host}/storage/v1/upload/resumable`,
        retryDelays: [0, 3000, 5000, 10000, 20000],
        headers: { authorization: `Bearer ${session.access_token}`, "x-upsert": "false" },
        uploadDataDuringCreation: true, removeFingerprintOnSuccess: true, chunkSize: 6 * 1024 * 1024,
        metadata: { bucketName: BUCKET, objectName: path, contentType: blob.type || "application/octet-stream", cacheControl: "31536000" },
        onError: reject, onProgress, onSuccess: () => resolve(),
      });
      signal?.addEventListener("abort", () => { void upload.abort(true); reject(new DOMException("Upload cancelled", "AbortError")); });
      upload.findPreviousUploads().then((prev) => { if (prev.length) upload.resumeFromPreviousUpload(prev[0]); upload.start(); });
    });
  }
  async addPhoto(meta: NewPhoto, original: Blob, thumb: Blob, onProgress?: (sent: number, total: number) => void, signal?: AbortSignal) {
    const base = `${this.familyId}/${meta.hash}`;
    await this.send(base + "/thumb.webp", thumb, undefined, signal);
    await this.send(base + "/original", original, onProgress, signal);
    const { data, error } = await this.client.from("photos").insert({
      family_id: this.familyId, uploaded_by: meta.uploadedBy, storage_path: base + "/original", thumb_path: base + "/thumb.webp", title: meta.title,
      taken_year: meta.takenYear ?? null, place: meta.place ?? null, bytes: meta.bytes, width: meta.width, height: meta.height, content_hash: meta.hash, needs_review: meta.needsReview,
    }).select().single();
    if (error) throw error; return toPhoto(data);
  }
  async updatePhoto(id: string, patch: Partial<Photo>) {
    const row: Row = {};
    if ("title" in patch) row.title = patch.title; if ("story" in patch) row.story = patch.story; if ("place" in patch) row.place = patch.place;
    if ("takenYear" in patch) row.taken_year = patch.takenYear ?? null; if ("needsReview" in patch) row.needs_review = patch.needsReview;
    if ("favouriteBy" in patch) row.favourite_by = patch.favouriteBy; if ("people" in patch) row.people = patch.people;
    const { error } = await this.client.from("photos").update(row).eq("id", id); if (error) throw error;
  }
  async deletePhoto(id: string) {
    const { data } = await this.client.from("photos").select("storage_path, thumb_path").eq("id", id).maybeSingle();
    const { error } = await this.client.from("photos").delete().eq("id", id); if (error) throw error;
    if (data) await this.client.storage.from(BUCKET).remove([data.storage_path, data.thumb_path].filter(Boolean));
  }
  async photoUrl(photo: Photo, size: "thumb" | "full") {
    const path = `${this.familyId}/${photo.hash}/${size === "thumb" ? "thumb.webp" : "original"}`;
    const { data } = await this.client.storage.from(BUCKET).createSignedUrl(path, 3600);
    return data?.signedUrl ?? "";
  }
  async listComments(photoId: string): Promise<Comment[]> {
    const { data } = await this.client.from("comments").select("*").eq("photo_id", photoId).order("created_at");
    return (data ?? []).map((c) => ({ id: c.id, photoId: c.photo_id, authorId: c.author_id, body: c.body, createdAt: Date.parse(c.created_at) }));
  }
  async addComment(photoId: string, authorId: string, body: string) {
    const { error } = await this.client.from("comments").insert({ family_id: this.familyId, photo_id: photoId, author_id: authorId, body }); if (error) throw error;
  }
  async listActivity(limit = 50): Promise<Activity[]> {
    const { data } = await this.client.from("activity").select("*").eq("family_id", this.familyId).order("created_at", { ascending: false }).limit(limit);
    return (data ?? []).map((a) => ({ id: String(a.id), actorId: a.actor_id, verb: a.verb, detail: a.detail?.text ?? "", photoId: a.detail?.photoId, createdAt: Date.parse(a.created_at) }));
  }
  async log(actorId: string, verb: string, detail: string, photoId?: string) {
    await this.client.from("activity").insert({ family_id: this.familyId, actor_id: actorId, verb, detail: { text: detail, photoId } });
  }
  subscribe(listener: (t: ChangeTable) => void) { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; }
  announce(memberId: string, where: string) { void this.room.track({ memberId, where }); }
  others(where: string, selfId: string) { return this.presence.filter((p) => p.where === where && p.memberId !== selfId); }
}
