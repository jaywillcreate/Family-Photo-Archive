import type { Role } from "../permissions.ts";

export type Member = { id: string; name: string; initials: string; role: Role; tone?: string; branch?: string };
export type Photo = {
  id: string; title: string; story?: string; takenYear?: number; place?: string; folder: string;
  uploadedBy: string; createdAt: number; bytes: number; width: number; height: number;
  hash: string; needsReview: boolean; favouriteBy: string[]; people: string[];
  /** Set for pictures served as plain files (the seeded placeholders). Uploaded photos resolve through the store. */
  src?: string;
};
export type Comment = { id: string; photoId: string; authorId: string; body: string; createdAt: number };
export type Activity = { id: string; actorId: string; verb: string; detail: string; photoId?: string; createdAt: number };
export type Presence = { memberId: string; where: string; at: number };
export type NewPhoto = Omit<Photo, "id" | "createdAt" | "favouriteBy" | "people" | "src">;
export type ChangeTable = "photos" | "comments" | "activity" | "presence" | "members";

/**
 * Everything the screens need from a backend. Two adapters implement it:
 * `local` (this browser only, for trying the site with no account) and `supabase` (shared, live).
 */
export interface ArchiveStore {
  readonly kind: "local" | "supabase";
  listMembers(): Promise<Member[]>;
  /** Changes a member's role. The caller checks `canAssignRole` first; the database checks again. */
  setRole(memberId: string, role: Member["role"]): Promise<void>;
  listPhotos(): Promise<Photo[]>;
  getPhoto(id: string): Promise<Photo | undefined>;
  findByHash(hash: string): Promise<Photo | undefined>;
  /** Stores the original and its thumbnail, then the record. Reports bytes sent so far. */
  addPhoto(meta: NewPhoto, original: Blob, thumb: Blob, onProgress?: (sent: number, total: number) => void, signal?: AbortSignal): Promise<Photo>;
  updatePhoto(id: string, patch: Partial<Photo>): Promise<void>;
  deletePhoto(id: string): Promise<void>;
  photoUrl(photo: Photo, size: "thumb" | "full"): Promise<string>;
  listComments(photoId: string): Promise<Comment[]>;
  addComment(photoId: string, authorId: string, body: string): Promise<void>;
  listActivity(limit?: number): Promise<Activity[]>;
  log(actorId: string, verb: string, detail: string, photoId?: string): Promise<void>;
  /** Called whenever anyone, in any tab or on any device, changes a table. Returns an unsubscribe. */
  subscribe(listener: (table: ChangeTable) => void): () => void;
  /** Says where this member is looking; `others` lists everyone else seen in the last few seconds. */
  announce(memberId: string, where: string): void;
  others(where: string, selfId: string): Presence[];
}
