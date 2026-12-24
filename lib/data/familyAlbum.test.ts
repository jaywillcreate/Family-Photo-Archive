import { test } from "node:test";
import assert from "node:assert/strict";
import { byName, isLinked, linkedHash, linkedSrc, planSync, sized, titleOf, yearInName } from "./familyAlbum.ts";

test("new Drive pictures are linked once, and duplicates in the listing are ignored", () => {
  const remote = [{ id: "a", name: "a.jpg" }, { id: "b", name: "b.jpg" }, { id: "a", name: "a.jpg" }];
  const plan = planSync(remote, [{ id: "p1", hash: linkedHash("b") }, { id: "p2", hash: "abc" }]);
  assert.deepEqual(plan.toLink.map((r) => r.id), ["a"]);
  assert.deepEqual(plan.toAdd, ["p1"]);
});
test("a second sync does nothing", () => {
  const remote = [{ id: "a", name: "a.jpg" }];
  const plan = planSync(remote, [{ id: "p1", hash: linkedHash("a") }], { photoIds: ["p1"] });
  assert.deepEqual(plan, { toLink: [], toAdd: [] });
});
test("a picture taken out of the album by hand is put back only if it is still in the folder", () => {
  assert.deepEqual(planSync([], [{ id: "p1", hash: linkedHash("gone") }], { photoIds: [] }).toAdd, []);
  assert.deepEqual(planSync([{ id: "x", name: "x.jpg" }], [{ id: "p1", hash: linkedHash("x") }], { photoIds: [] }).toAdd, ["p1"]);
});
test("linked pictures come in two sizes; plain files in one", () => {
  assert.equal(sized(linkedSrc("abc"), "thumb"), "/api/family-album/img/abc?w=640");
  assert.equal(sized(linkedSrc("abc"), "full"), "/api/family-album/img/abc?w=2000");
  assert.equal(sized("/pictures/boat.svg", "full"), "/pictures/boat.svg");
  assert.equal(isLinked({ hash: linkedHash("abc") }), true);
  assert.equal(isLinked({ hash: "9f2c" }), false);
});
test("titles and years are read from file names", () => {
  assert.equal(titleOf("Nani_wedding-1958.JPG"), "Nani wedding 1958");
  assert.equal(yearInName("Nani_wedding-1958.JPG"), 1958);
  assert.equal(yearInName("IMG_20481234.jpg"), undefined);
  assert.equal(yearInName("scan 0147.tif"), undefined);
  assert.equal(yearInName("party 2090.jpg", 2026), undefined);
});
test("scanner file names give a plain title, no year, and sort by page", () => {
  const name = "Scan Dec 12, 2026 at 12.13 PM page 10.jpg";
  assert.equal(titleOf(name), "Scan, page 10");
  assert.equal(yearInName(name, 2026), undefined);
  assert.equal(titleOf("Scan Dec 12, 2026 at 12.13 PM.jpg"), "Scan");
  const sorted = ["page 10.jpg", "page 2.jpg", "page 1.jpg"].map((n) => ({ name: "Scan Dec 12, 2026 at 12.13 PM " + n })).sort(byName);
  assert.deepEqual(sorted.map((s) => titleOf(s.name)), ["Scan, page 1", "Scan, page 2", "Scan, page 10"]);
});
