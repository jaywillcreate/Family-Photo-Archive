import { test } from "node:test";
import assert from "node:assert/strict";
import { ROLES, can, canAssignRole, grant } from "./permissions.ts";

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
