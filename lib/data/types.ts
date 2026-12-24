import type { Role } from "../permissions.ts";

export type Member = {
  id: string; name: string; initials: string; role: Role; tone?: string; branch?: string;
  /** The rest of a profile. All optional; a relative can fill them in later. */
  email?: string; livesIn?: string; born?: number; bio?: string;
  /** A small square picture as a data URL (about 256px), or a URL. Initials show when it is missing. */
  avatar?: string; joinedAt?: number;
};
/** What is needed to add a profile. The store gives it an id and its initials. */
export type NewMember = Pick<Member, "name" | "role"> & Partial<Pick<Member, "tone" | "branch" | "email" | "livesIn" | "born" | "bio" | "avatar">>;
/** What a profile's owner (or a manager) may change. The role is changed with `setRole`, never here. */
export type MemberPatch = Partial<Omit<NewMember, "role">>;
export type Photo = {
  id: string; title: string; story?: string; takenYear?: number; place?: string; folder: string;
  uploadedBy: string; createdAt: number; bytes: number; width: number; height: number;
  hash: string; needsReview: boolean; favouriteBy: string[]; people: string[];
  /** Set for pictures served as plain files (the seeded placeholders). Uploaded photos resolve through the store. */
  src?: string;
};
/** Someone in the family tree. Many relatives never have a profile; `memberId` links the ones who do. */
export type Person = {
  id: string; name: string; born?: number; died?: number; birthplace?: string; livesIn?: string; story?: string; tone?: string; memberId?: string;
  /** Up to two. A partnership is recorded on both people. */
  parentIds: string[]; partnerIds: string[];
};
export type NewPerson = Omit<Person, "id">;
/** A set of photos with a title and a story. A photo can be in several albums; deleting an album never deletes photos. */
export type Album = {
  id: string; title: string; story?: string; coverId?: string; photoIds: string[]; createdBy: string; createdAt: number;
  /** "drive" marks the one album that is kept in step with the family's Google Drive folder. */
  source?: "drive";
};
export type Comment = { id: string; photoId: string; authorId: string; body: string; createdAt: number };
export type Activity = { id: string; actorId: string; verb: string; detail: string; photoId?: string; createdAt: number };
export type Presence = { memberId: string; where: string; at: number };
export type NewPhoto = Omit<Photo, "id" | "createdAt" | "favouriteBy" | "people" | "src">;
export type ChangeTable = "photos" | "comments" | "activity" | "presence" | "members" | "people" | "albums";

/**
 * Everything the screens need from a backend. Two adapters implement it:
 * `local` (this browser only, for trying the site with no account) and `supabase` (shared, live).
 */
export interface ArchiveStore {
  readonly kind: "local" | "supabase";
  listMembers(): Promise<Member[]>;
  /** Changes a member's role. The caller checks `canAssignRole` first; the database checks again. */
  setRole(memberId: string, role: Member["role"]): Promise<void>;
  /** Adds a profile. The caller checks who may add and which role they may give; the database checks again. */
  addMember(profile: NewMember): Promise<Member>;
  /** Changes a profile's details. Fields set to `undefined` are cleared. */
  updateMember(memberId: string, patch: MemberPatch): Promise<void>;
  /** Removes a profile. Their photos and comments stay in the archive, shown as from a former member. */
  removeMember(memberId: string): Promise<void>;
  listPeople(): Promise<Person[]>;
  /** Writes whole relative records, new or changed, together: `savePerson` in lib/data/tree.ts works out which. */
  putPeople(people: Person[]): Promise<void>;
  /** Removes a relative and writes the records that pointed at them (`unlinkPerson`). */
  deletePerson(id: string, relinked: Person[]): Promise<void>;
  listAlbums(): Promise<Album[]>;
  /** Writes an album's title, story, cover and order. */
  putAlbum(album: Album): Promise<void>;
  deleteAlbum(id: string): Promise<void>;
  /** Adds or removes photos without touching the rest, so several uploads finishing together cannot overwrite each other. */
  addToAlbum(albumId: string, photoIds: string[]): Promise<void>;
  removeFromAlbum(albumId: string, photoIds: string[]): Promise<void>;
  listPhotos(): Promise<Photo[]>;
  getPhoto(id: string): Promise<Photo | undefined>;
  findByHash(hash: string): Promise<Photo | undefined>;
  /** Stores the original and its thumbnail, then the record. Reports bytes sent so far. */
  addPhoto(meta: NewPhoto, original: Blob, thumb: Blob, onProgress?: (sent: number, total: number) => void, signal?: AbortSignal): Promise<Photo>;
  /** Records a picture that lives somewhere else (the family's Drive folder) without copying it. `src` is where to load it from. */
  linkPhoto(meta: NewPhoto, src: string): Promise<Photo>;
  updatePhoto(id: string, patch: Partial<Photo>): Promise<void>;
  /**
   * Adds or removes the signed-in member's own name on a photo ("That's me").
   * A backend must allow this for every role, including a Viewer, who may not otherwise edit photos.
   */
  tagSelf(photoId: string, name: string, on: boolean): Promise<void>;
  deletePhoto(id: string): Promise<void>;
  /**
   * Replaces a person's name wherever photos name them, after a profile or a relative is renamed.
   * A backend must allow this for the renamed person themselves, whatever their role's right to edit photos.
   */
  renameInPhotos(oldName: string, newName: string): Promise<void>;
  photoUrl(photo: Photo, size: "thumb" | "full"): Promise<string>;
  listComments(photoId: string): Promise<Comment[]>;
  addComment(photoId: string, authorId: string, body: string): Promise<void>;
  deleteComment(commentId: string): Promise<void>;
  listActivity(limit?: number): Promise<Activity[]>;
  log(actorId: string, verb: string, detail: string, photoId?: string): Promise<void>;
  /** Called whenever anyone, in any tab or on any device, changes a table. Returns an unsubscribe. */
  subscribe(listener: (table: ChangeTable) => void): () => void;
  /** Says where this member is looking; `others` lists everyone else seen in the last few seconds. */
  announce(memberId: string, where: string): void;
  others(where: string, selfId: string): Presence[];
  /** Resolves when the backend can be used; rejects with a readable reason when it cannot. */
  ready(): Promise<void>;
  /** Local mode only: a backup of everything except the picture files, and a way to start over. */
  exportData?(): Promise<unknown>;
  reset?(): Promise<void>;
}
