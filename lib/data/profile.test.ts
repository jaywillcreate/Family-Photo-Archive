import { test } from "node:test";
import assert from "node:assert/strict";
import { draftOf, emptyDraft, initialsOf, profileFields, validateProfile } from "./profile.ts";
import type { Member } from "./types.ts";

const nk: Member = { id: "nk", name: "Nalini Khan", initials: "NK", role: "owner", email: "nalini@example.com" };
const rp: Member = { id: "rp", name: "Rajendra Persaud", initials: "RP", role: "admin" };

test("initials come from the first and last name", () => {
  assert.equal(initialsOf("Nalini Khan"), "NK");
  assert.equal(initialsOf("  maya  anjali   khan "), "MK");
  assert.equal(initialsOf("Asha"), "AS");
  assert.equal(initialsOf(""), "?");
});
test("a profile needs a name nobody else has", () => {
  assert.equal(validateProfile(emptyDraft, []).name, "Enter a name");
  assert.ok(validateProfile({ ...emptyDraft, name: "nalini  khan" }, [nk, rp]).name);
  assert.equal(validateProfile({ ...emptyDraft, name: "Nalini Khan" }, [nk, rp], "nk").name, undefined);
});
test("email is optional, but must be well formed and not taken", () => {
  assert.equal(validateProfile({ ...emptyDraft, name: "A B" }, [nk]).email, undefined);
  assert.ok(validateProfile({ ...emptyDraft, name: "A B", email: "nope" }, [nk]).email);
  assert.ok(validateProfile({ ...emptyDraft, name: "A B", email: "Nalini@Example.com" }, [nk]).email);
});
test("birth year must be a real year, not in the future", () => {
  const born = (v: string) => validateProfile({ ...emptyDraft, name: "A B", born: v }, [], undefined, 2026).born;
  assert.equal(born("1962"), undefined);
  assert.ok(born("2027")); assert.ok(born("19x2")); assert.ok(born("1700"));
});
test("long text and unknown colours are refused", () => {
  assert.ok(validateProfile({ ...emptyDraft, name: "A B", bio: "x".repeat(601) }, []).bio);
  assert.ok(validateProfile({ ...emptyDraft, name: "A B", tone: "purple" }, []).tone);
});
test("a draft round-trips, and empty text is saved as not set", () => {
  const f = profileFields({ ...draftOf(nk), branch: "  Khan,   Toronto ", born: "1984", bio: " " });
  assert.deepEqual(f, { name: "Nalini Khan", email: "nalini@example.com", branch: "Khan, Toronto", livesIn: undefined, born: 1984, bio: undefined, tone: undefined, avatar: undefined });
});
