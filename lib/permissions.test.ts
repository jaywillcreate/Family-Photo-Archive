import { test } from "node:test";
import assert from "node:assert/strict";
import { ROLES, can, canAssignRole, canEditProfile, canRemoveProfile, grant, rolesToOffer } from "./permissions.ts";

test("owner can do everything", () => {
  assert.ok(can("owner", "site.settings") && can("owner", "photos.delete"));
});
test("contributor edits only their own uploads", () => {
  assert.equal(can("contributor", "photos.edit"), false);
  assert.equal(can("contributor", "photos.edit", { ownsTarget: true }), true);
});
test("guest sees only what a link shares", () => {
  assert.equal(can("guest", "photos.view"), false);
  assert.equal(can("guest", "photos.view", { viaShareLink: true }), true);
  assert.equal(can("guest", "photos.download", { viaShareLink: true }), false);
});
test("access never widens going down the roles", () => {
  const rank = { yes: 3, own: 2, link: 1, no: 0 };
  for (const cap of ["photos.view", "photos.edit", "photos.delete", "members.manage", "site.settings"] as const)
    for (let i = 1; i < ROLES.length; i++) assert.ok(rank[grant(ROLES[i], cap)] <= rank[grant(ROLES[i - 1], cap)], cap);
});
test("roles are handed out downward only", () => {
  assert.equal(canAssignRole("admin", "editor"), true);
  assert.equal(canAssignRole("admin", "owner"), false);
  assert.equal(canAssignRole("editor", "viewer"), false);
});

const owner = { id: "o", role: "owner" } as const, admin = { id: "a", role: "admin" } as const;
const editor = { id: "e", role: "editor" } as const, viewer = { id: "v", role: "viewer" } as const;
const all = [owner, admin, editor, viewer];
test("everyone edits their own profile; managers edit roles below them", () => {
  assert.equal(canEditProfile(viewer, viewer), true);
  assert.equal(canEditProfile(viewer, editor), false);
  assert.equal(canEditProfile(editor, viewer), false);
  assert.equal(canEditProfile(admin, editor), true);
  assert.equal(canEditProfile(admin, owner), false);
  assert.equal(canEditProfile(admin, { id: "a2", role: "admin" }), false);
});
test("profiles are removed by their owner or a manager above them", () => {
  assert.equal(canRemoveProfile(viewer, viewer, all), true);
  assert.equal(canRemoveProfile(admin, viewer, all), true);
  assert.equal(canRemoveProfile(editor, viewer, all), false);
  assert.equal(canRemoveProfile(admin, owner, all), false);
});
test("the last owner cannot be removed, even by themselves", () => {
  assert.equal(canRemoveProfile(owner, owner, all), false);
  assert.equal(canRemoveProfile(owner, owner, [...all, { id: "o2", role: "owner" }]), true);
});
test("only managers hand out roles, never guest and never their own or higher", () => {
  assert.deepEqual(rolesToOffer("owner"), ["admin", "editor", "contributor", "viewer"]);
  assert.deepEqual(rolesToOffer("admin"), ["editor", "contributor", "viewer"]);
  assert.deepEqual(rolesToOffer("editor"), []);
});
