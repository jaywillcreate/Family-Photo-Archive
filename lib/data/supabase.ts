import { sized } from "./familyAlbum.ts";
import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import * as tus from "tus-js-client";
import type { Activity, Album, ArchiveStore, ChangeTable, Comment, Member, MemberPatch, NewMember, NewPhoto, Person, Photo, Presence } from "./types.ts";
import { initialsOf } from "./profile.ts";

const BUCKET = "photos";
type Row = Record<string, any>;
const MEMBER_COLUMNS = "id, display_name, role, branch, email, tone, lives_in, born, bio, avatar, created_at";
const toMember = (m: Row): Member => ({
  id: m.id, name: m.display_name, initials: initialsOf(m.display_name), role: m.role, branch: m.branch ?? undefined, email: m.email ?? undefined, tone: m.tone ?? undefined,
  livesIn: m.lives_in ?? undefined, born: m.born ?? undefined, bio: m.bio ?? undefined, avatar: m.avatar ?? undefined, joinedAt: m.created_at ? Date.parse(m.created_at) : undefined,
});
/** Profile fields as columns. A field present but `undefined` is written as null, which clears it. */
const memberRow = (p: MemberPatch): Row => {
  const row: Row = {};
  if ("name" in p) row.display_name = p.name; if ("branch" in p) row.branch = p.branch ?? null; if ("email" in p) row.email = p.email ?? null;
  if ("tone" in p) row.tone = p.tone ?? null; if ("livesIn" in p) row.lives_in = p.livesIn ?? null; if ("born" in p) row.born = p.born ?? null;
  if ("bio" in p) row.bio = p.bio ?? null; if ("avatar" in p) row.avatar = p.avatar ?? null;
  return row;
};
const toPhoto = (r: Row): Photo => ({
  id: r.id, title: r.title ?? "Untitled", story: r.story ?? undefined, takenYear: r.taken_year ?? undefined, place: r.place ?? undefined,
  folder: r.folder_name ?? "", uploadedBy: r.uploaded_by, createdAt: Date.parse(r.created_at), bytes: r.bytes ?? 0, width: r.width ?? 0, height: r.height ?? 0,
  hash: r.content_hash, needsReview: r.needs_review, favouriteBy: r.favourite_by ?? [], people: r.people ?? [],
  ...(r.external_src ? { src: r.external_src as string } : {}),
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
      .on("postgres_changes", { event: "*", schema: "public", table: "members", filter: `family_id=eq.${familyId}` }, emit("members"))
      .on("postgres_changes", { event: "*", schema: "public", table: "albums", filter: `family_id=eq.${familyId}` }, emit("albums"))
      .on("postgres_changes", { event: "*", schema: "public", table: "album_photos" }, emit("albums"))
      .on("postgres_changes", { event: "*", schema: "public", table: "people", filter: `family_id=eq.${familyId}` }, emit("people"))
      .on("postgres_changes", { event: "*", schema: "public", table: "relationships", filter: `family_id=eq.${familyId}` }, emit("people"))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "activity", filter: `family_id=eq.${familyId}` }, emit("activity"))
      .on("presence", { event: "sync" }, () => {
        this.presence = Object.values(this.room.presenceState()).flat().map((p: any) => ({ memberId: p.memberId, where: p.where, at: Date.now() }));
        emit("presence")();
      })
      .subscribe();
  }
  private changed(t: ChangeTable) { this.listeners.forEach((l) => l(t)); }
  async ready() { const { error } = await this.client.from("members").select("id").eq("family_id", this.familyId).limit(1); if (error) throw error; }
  async listMembers(): Promise<Member[]> {
    const { data, error } = await this.client.from("members").select(MEMBER_COLUMNS).eq("family_id", this.familyId).neq("status", "paused").order("created_at");
    if (error) throw error;
    return (data ?? []).map(toMember);
  }
  async setRole(memberId: string, role: Member["role"]) {
    const { error } = await this.client.from("members").update({ role }).eq("id", memberId); if (error) throw error;
    this.changed("members");
  }
  async addMember(profile: NewMember) {
    const { data, error } = await this.client.from("members").insert({ family_id: this.familyId, role: profile.role, ...memberRow(profile) }).select(MEMBER_COLUMNS).single();
    if (error) throw error; this.changed("members"); return toMember(data);
  }
  async updateMember(memberId: string, patch: MemberPatch) {
    const { error } = await this.client.from("members").update(memberRow(patch)).eq("id", memberId); if (error) throw error;
    this.changed("members");
  }
  async removeMember(memberId: string) {
    const { error } = await this.client.from("members").delete().eq("id", memberId); if (error) throw error;
    this.changed("members");
  }
  /** A relationship row reads "person_id has relative_id as their parent" or "... as their partner". */
  async listPeople(): Promise<Person[]> {
    const [people, links] = await Promise.all([
      this.client.from("people").select("*").eq("family_id", this.familyId), this.client.from("relationships").select("person_id, relative_id, kind").eq("family_id", this.familyId),
    ]);
    if (people.error) throw people.error; if (links.error) throw links.error;
    const of = (id: string, kind: string) => (links.data ?? []).filter((l) => l.person_id === id && l.kind === kind).map((l) => l.relative_id as string);
    const year = (v: unknown) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : undefined; };
    return (people.data ?? []).map((r) => ({
      id: r.id, name: r.full_name, born: year(r.born), died: year(r.died), birthplace: r.birthplace ?? undefined, livesIn: r.lives_in ?? undefined, story: r.story ?? undefined,
      tone: r.tone ?? undefined, memberId: r.member_id ?? undefined, parentIds: of(r.id, "parent"), partnerIds: of(r.id, "partner"),
    })).sort((a, b) => (a.born ?? 9999) - (b.born ?? 9999) || a.name.localeCompare(b.name));
  }
  async putPeople(list: Person[]) {
    if (!list.length) return;
    const ids = list.map((p) => p.id);
    const up = await this.client.from("people").upsert(list.map((p) => ({
      id: p.id, family_id: this.familyId, full_name: p.name, born: p.born ? String(p.born) : null, died: p.died ? String(p.died) : null, birthplace: p.birthplace ?? null,
      lives_in: p.livesIn ?? null, story: p.story ?? null, tone: p.tone ?? null, member_id: p.memberId ?? null,
    })));
    if (up.error) throw up.error;
    // Replace these people's own links. Links other people hold to them are those people's records.
    const gone = await this.client.from("relationships").delete().in("person_id", ids); if (gone.error) throw gone.error;
    const rows = list.flatMap((p) => [...p.parentIds.map((r) => ({ kind: "parent", relative_id: r, person_id: p.id })), ...p.partnerIds.map((r) => ({ kind: "partner", relative_id: r, person_id: p.id }))]).map((r) => ({ ...r, family_id: this.familyId }));
    if (rows.length) { const add = await this.client.from("relationships").insert(rows); if (add.error) throw add.error; }
    this.changed("people");
  }
  async deletePerson(id: string, relinked: Person[]) {
    const { error } = await this.client.from("people").delete().eq("id", id); if (error) throw error; // their relationship rows cascade
    await this.putPeople(relinked); this.changed("people");
  }
  async listAlbums(): Promise<Album[]> {
    const { data, error } = await this.client.from("albums").select("id, title, story, cover_photo_id, created_by, created_at, source, album_photos(photo_id, position)").eq("family_id", this.familyId).order("created_at");
    if (error) throw error;
    return (data ?? []).map((a: Row) => ({
      id: a.id, title: a.title, story: a.story ?? undefined, coverId: a.cover_photo_id ?? undefined, createdBy: a.created_by, createdAt: Date.parse(a.created_at), ...(a.source === "drive" ? { source: "drive" as const } : {}),
      photoIds: [...(a.album_photos ?? [])].sort((x: Row, y: Row) => x.position - y.position).map((x: Row) => x.photo_id),
    }));
  }
  async putAlbum(album: Album) {
    const up = await this.client.from("albums").upsert({ id: album.id, family_id: this.familyId, title: album.title, story: album.story ?? null, cover_photo_id: album.coverId ?? null, created_by: album.createdBy, source: album.source ?? null });
    if (up.error) throw up.error;
    const gone = await this.client.from("album_photos").delete().eq("album_id", album.id); if (gone.error) throw gone.error;
    if (album.photoIds.length) { const add = await this.client.from("album_photos").insert(album.photoIds.map((photo_id, position) => ({ album_id: album.id, photo_id, position }))); if (add.error) throw add.error; }
    this.changed("albums");
  }
  async deleteAlbum(id: string) { const { error } = await this.client.from("albums").delete().eq("id", id); if (error) throw error; this.changed("albums"); }
  async addToAlbum(albumId: string, photoIds: string[]) {
    const { count } = await this.client.from("album_photos").select("photo_id", { count: "exact", head: true }).eq("album_id", albumId);
    const { error } = await this.client.from("album_photos").upsert(photoIds.map((photo_id, i) => ({ album_id: albumId, photo_id, position: (count ?? 0) + i })), { onConflict: "album_id,photo_id", ignoreDuplicates: true });
    if (error) throw error; this.changed("albums");
  }
  async removeFromAlbum(albumId: string, photoIds: string[]) {
    const { error } = await this.client.from("album_photos").delete().eq("album_id", albumId).in("photo_id", photoIds); if (error) throw error; this.changed("albums");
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
  async linkPhoto(meta: NewPhoto, src: string) {
    const { data, error } = await this.client.from("photos").insert({
      family_id: this.familyId, uploaded_by: meta.uploadedBy, storage_path: "external/" + meta.hash, external_src: src, title: meta.title, folder_name: meta.folder,
      taken_year: meta.takenYear ?? null, place: meta.place ?? null, bytes: meta.bytes, width: meta.width, height: meta.height, content_hash: meta.hash, needs_review: meta.needsReview,
    }).select().single();
    if (error) throw error; return toPhoto(data);
  }
  async tagSelf(photoId: string, _name: string, on: boolean) {
    // The database adds or removes the caller's own profile name, so the name sent here is not trusted.
    const { error } = await this.client.rpc("tag_me", { photo: photoId, tagged: on }); if (error) throw error;
  }
  async updatePhoto(id: string, patch: Partial<Photo>) {
    const row: Row = {};
    if ("title" in patch) row.title = patch.title; if ("story" in patch) row.story = patch.story; if ("place" in patch) row.place = patch.place;
    if ("takenYear" in patch) row.taken_year = patch.takenYear ?? null; if ("needsReview" in patch) row.needs_review = patch.needsReview;
    if ("favouriteBy" in patch) row.favourite_by = patch.favouriteBy; if ("people" in patch) row.people = patch.people;
    const { error } = await this.client.from("photos").update(row).eq("id", id); if (error) throw error;
  }
  /** Done in the database (0005_rename_in_photos.sql) so it also works for roles that may not edit photos. */
  async renameInPhotos(oldName: string, newName: string) {
    if (oldName === newName) return;
    const { error } = await this.client.rpc("rename_in_photos", { family: this.familyId, old_name: oldName, new_name: newName }); if (error) throw error;
    this.changed("photos");
  }
  async deletePhoto(id: string) {
    const { data } = await this.client.from("photos").select("storage_path, thumb_path").eq("id", id).maybeSingle();
    const { error } = await this.client.from("photos").delete().eq("id", id); if (error) throw error;
    if (data) await this.client.storage.from(BUCKET).remove([data.storage_path, data.thumb_path].filter(Boolean));
  }
  async photoUrl(photo: Photo, size: "thumb" | "full") {
    if (photo.src) return sized(photo.src, size);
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
  async deleteComment(commentId: string) { const { error } = await this.client.from("comments").delete().eq("id", commentId); if (error) throw error; }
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
