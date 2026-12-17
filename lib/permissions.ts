/** Roles run from most to least access. Keep this order everywhere roles are listed. */
export const ROLES = ["owner", "admin", "editor", "contributor", "viewer", "guest"] as const;
export type Role = (typeof ROLES)[number];

/** "yes": allowed. "own": only on the person's own uploads. "link": only what a share link shows. "no": not allowed. */
export type Grant = "yes" | "own" | "link" | "no";

export const CAPABILITIES = {
  "photos.view": { group: "Photos and folders", label: "View photos and albums" },
  "photos.download": { group: "Photos and folders", label: "Download originals" },
  "photos.upload": { group: "Photos and folders", label: "Upload and scan" },
  "photos.edit": { group: "Photos and folders", label: "Edit captions, dates and tags" },
  "folders.organise": { group: "Photos and folders", label: "Organise folders and albums" },
  "photos.delete": { group: "Photos and folders", label: "Delete permanently" },
  "tree.view": { group: "Family tree", label: "View the tree and profiles" },
  "tree.edit": { group: "Family tree", label: "Add and edit relatives" },
  "comments.write": { group: "Sharing and slideshows", label: "Comment and react" },
  "slideshows.build": { group: "Sharing and slideshows", label: "Build slideshows" },
  "share.outside": { group: "Sharing and slideshows", label: "Share outside the family" },
  "members.manage": { group: "Portal", label: "Invite and manage members" },
  "content.review": { group: "Portal", label: "Review flagged content" },
  "site.settings": { group: "Portal", label: "Site settings, storage and billing" },
} as const;
export type Capability = keyof typeof CAPABILITIES;

const Y = "yes", O = "own", L = "link", N = "no";
/** One row per capability, one column per role in ROLES order. This is the table on the Members screen. */
const MATRIX: Record<Capability, readonly Grant[]> = {
  "photos.view": [Y, Y, Y, Y, Y, L],
  "photos.download": [Y, Y, Y, Y, Y, N],
  "photos.upload": [Y, Y, Y, Y, N, N],
  "photos.edit": [Y, Y, Y, O, N, N],
  "folders.organise": [Y, Y, Y, O, N, N],
  "photos.delete": [Y, Y, O, N, N, N],
  "tree.view": [Y, Y, Y, Y, Y, N],
  "tree.edit": [Y, Y, Y, N, N, N],
  "comments.write": [Y, Y, Y, Y, Y, N],
  "slideshows.build": [Y, Y, Y, Y, N, N],
  "share.outside": [Y, Y, Y, N, N, N],
  "members.manage": [Y, Y, N, N, N, N],
  "content.review": [Y, Y, N, N, N, N],
  "site.settings": [Y, N, N, N, N, N],
};

export function grant(role: Role, capability: Capability): Grant {
  return MATRIX[capability][ROLES.indexOf(role)];
}

/**
 * Can this role do this? Pass what is known about the target:
 * `ownsTarget` for a person's own upload, `viaShareLink` for something a share link exposes.
 */
export function can(role: Role, capability: Capability, target: { ownsTarget?: boolean; viaShareLink?: boolean } = {}): boolean {
  const g = grant(role, capability);
  if (g === "yes") return true;
  if (g === "own") return target.ownsTarget === true;
  if (g === "link") return target.viaShareLink === true;
  return false;
}

/** A member may only hand out roles below their own, and only if they can manage members. */
export function canAssignRole(actor: Role, newRole: Role): boolean {
  return can(actor, "members.manage") && ROLES.indexOf(newRole) > ROLES.indexOf(actor);
}

type Who = { id: string; role: Role };
const rank = (r: Role) => ROLES.indexOf(r);

/** Anyone edits their own profile. Someone who manages members also edits the profiles of roles below their own. */
export function canEditProfile(actor: Who, target: Who): boolean {
  return actor.id === target.id || (can(actor.role, "members.manage") && rank(target.role) > rank(actor.role));
}

/**
 * Anyone may remove their own profile, and a manager may remove roles below their own.
 * The archive must always keep one Owner, so the last Owner cannot be removed by anyone.
 */
export function canRemoveProfile(actor: Who, target: Who, everyone: readonly Who[]): boolean {
  if (target.role === "owner" && everyone.filter((m) => m.role === "owner").length <= 1) return false;
  return actor.id === target.id || (can(actor.role, "members.manage") && rank(target.role) > rank(actor.role));
}

/** Roles this person may give to a profile they add. Guests are share links, never profiles. */
export function rolesToOffer(actor: Role): Role[] {
  return ROLES.filter((r) => r !== "guest" && canAssignRole(actor, r));
}
