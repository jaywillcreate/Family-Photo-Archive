import { test } from "node:test";
import assert from "node:assert/strict";
import { descendants, emptyPerson, generations, kin, personDraft, personFields, rows, savePerson, unlinkPerson, validatePerson, years } from "./tree.ts";
import { SEED_PEOPLE } from "./seed.ts";
import type { Person } from "./types.ts";

const P = SEED_PEOPLE;
const person = (id: string, parentIds: string[] = [], partnerIds: string[] = [], born?: number): Person => ({ id, name: id, parentIds, partnerIds, born });

test("the sample family sits on four rows, partners together", () => {
  const g = generations(P);
  assert.equal(g.get("sp"), 0); assert.equal(g.get("hp"), 0);
  assert.equal(g.get("ak"), 1); assert.equal(g.get("ok"), 1, "a partner with no parents entered shares the row");
  assert.equal(g.get("nk"), 2); assert.equal(g.get("mk"), 3);
  const r = rows(P);
  assert.equal(r.length, 4);
  const second = r[1].map((p) => p.id);
  assert.equal(Math.abs(second.indexOf("ak") - second.indexOf("ok")), 1, "partners are side by side");
});
test("a parent with no parents of their own sits one row above their child", () => {
  const g = generations([person("gp"), person("mum", ["gp"]), person("dad"), person("kid", ["mum", "dad"])]);
  assert.equal(g.get("dad"), 1); assert.equal(g.get("kid"), 2);
});
test("kin and descendants", () => {
  const k = kin(P, "nk");
  assert.deepEqual(k.parents.map((p) => p.id).sort(), ["ak", "ok"]);
  assert.deepEqual(k.siblings.map((p) => p.id), ["ik"]);
  assert.deepEqual(k.children.map((p) => p.id), ["mk"]);
  assert.ok(descendants(P, "sp").has("mk")); assert.ok(!descendants(P, "nk").has("ak"));
});
test("a relative needs a name and sane years", () => {
  assert.equal(validatePerson(emptyPerson, P).name, "Enter a name");
  const e = validatePerson({ ...emptyPerson, name: "X", born: "1990", died: "1980" }, P, undefined, 2026);
  assert.ok(e.died);
  assert.ok(validatePerson({ ...emptyPerson, name: "X", born: "2090" }, P, undefined, 2026).born);
});
test("loops in the tree are refused", () => {
  assert.ok(validatePerson({ ...emptyPerson, name: "Savitri", parentA: "mk" }, P, "sp").parentA, "a descendant cannot be a parent");
  assert.ok(validatePerson({ ...emptyPerson, name: "Nalini", parentA: "nk" }, P, "nk").parentA, "nobody is their own parent");
  assert.ok(validatePerson({ ...emptyPerson, name: "X", parentA: "ak", parentB: "ak" }, P).parentB);
  assert.ok(validatePerson({ ...emptyPerson, name: "X", born: "1950", parentA: "ak" }, P).parentA, "a parent is born before their child");
  assert.ok(validatePerson({ ...emptyPerson, name: "Nalini", parentA: "ak", partner: "ak" }, P, "nk").partner);
});
test("a profile links to one relative only", () => {
  assert.ok(validatePerson({ ...emptyPerson, name: "X", memberId: "nk" }, P).memberId);
  assert.equal(validatePerson({ ...emptyPerson, name: "Nalini Khan", memberId: "nk" }, P, "nk").memberId, undefined);
});
test("saving records a partnership on both sides, and removes it on both", () => {
  const added = savePerson(P, "new", personFields({ ...emptyPerson, name: "Sam", partner: "ik" }));
  assert.deepEqual(added.map((p) => p.id), ["new", "ik"]);
  assert.ok(added[1].partnerIds.includes("new"));
  const split = savePerson(P, "ak", { ...P.find((p) => p.id === "ak")!, partnerIds: [] });
  assert.deepEqual(split.find((p) => p.id === "ok")!.partnerIds, []);
});
test("adding a parent attaches them to the child, up to two", () => {
  const out = savePerson(P, "new", personFields({ ...emptyPerson, name: "Maya's dad" }), "mk");
  assert.deepEqual(out.find((p) => p.id === "mk")!.parentIds, ["nk", "new"]);
  assert.equal(savePerson(P, "new", personFields({ ...emptyPerson, name: "Third" }), "nk").length, 1, "a child with two parents is left alone");
});
test("removing someone clears every link to them", () => {
  const out = unlinkPerson(P, "ak");
  assert.deepEqual(out.map((p) => p.id).sort(), ["ik", "nk", "ok"]);
  assert.ok(out.every((p) => !p.parentIds.includes("ak") && !p.partnerIds.includes("ak")));
});
test("years read naturally", () => {
  assert.equal(years({ born: 1931, died: 2014 }), "1931 to 2014"); assert.equal(years({ born: 1990 }), "b. 1990"); assert.equal(years({}), "Dates unknown");
});
test("partners beyond the first survive an edit that does not touch them", () => {
  const two: Person = { ...P.find((p) => p.id === "ok")!, partnerIds: ["ak", "dr"] };
  const fields = personFields({ ...personDraft(two), story: "A new line." });
  assert.deepEqual(fields.partnerIds, ["ak", "dr"]);
  assert.deepEqual(personFields({ ...personDraft(two), partner: "" }).partnerIds, ["dr"], "clearing the shown partner leaves the others");
});
test("a parent cannot be made younger than a child they already have", () => {
  const anjali = P.find((p) => p.id === "ak")!;
  assert.ok(validatePerson({ ...personDraft(anjali), born: "1995" }, P, "ak", 2026).born, "Nalini was born in 1990");
  assert.equal(validatePerson({ ...personDraft(anjali), born: "1960" }, P, "ak", 2026).born, undefined);
});
test("the Parent shortcut checks the new parent against the child", () => {
  const v = (d: Partial<typeof emptyPerson>) => validatePerson({ ...emptyPerson, name: "New parent", ...d }, P, undefined, 2026, "nk");
  assert.ok(v({ born: "1995" }).born, "younger than the child");
  assert.ok(v({ parentA: "mk" }).parentA, "the child's own descendant cannot be the new parent's parent");
  assert.ok(v({ parentA: "nk" }).parentA, "nor can the child");
  assert.ok(v({ partner: "mk" }).partner);
  assert.equal(Object.keys(v({ born: "1962" })).length, 0);
});
