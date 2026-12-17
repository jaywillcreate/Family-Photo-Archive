import type { Person, NewPerson } from "./types.ts";

/** The family tree's rules, kept free of any screen or storage so they can be tested on their own. */

export const byId = (people: readonly Person[]) => new Map(people.map((p) => [p.id, p]));

export function kin(people: readonly Person[], id: string) {
  const map = byId(people), me = map.get(id);
  const parents = (me?.parentIds ?? []).map((p) => map.get(p)).filter(Boolean) as Person[];
  const partners = (me?.partnerIds ?? []).map((p) => map.get(p)).filter(Boolean) as Person[];
  const children = people.filter((p) => p.parentIds.includes(id));
  const siblings = me && me.parentIds.length ? people.filter((p) => p.id !== id && p.parentIds.some((x) => me.parentIds.includes(x))) : [];
  return { parents, partners, children, siblings };
}

/** Everyone below a person: children, their children, and so on. */
export function descendants(people: readonly Person[], id: string): Set<string> {
  const out = new Set<string>(), queue = [id];
  while (queue.length) {
    const cur = queue.pop()!;
    for (const p of people) if (p.parentIds.includes(cur) && !out.has(p.id)) { out.add(p.id); queue.push(p.id); }
  }
  return out;
}

/**
 * Which row each person sits on, oldest generation first (0). A child is one row below their parents,
 * partners share a row, and someone with no parents entered sits one row above their own children.
 */
export function generations(people: readonly Person[]): Map<string, number> {
  const gen = new Map(people.map((p) => [p.id, 0]));
  const known = (ids: readonly string[]) => ids.filter((i) => gen.has(i));
  for (let pass = 0; pass < people.length * 3 + 3; pass++) {
    let moved = false;
    for (const p of people) {
      let g = gen.get(p.id)!;
      const parents = known(p.parentIds);
      if (parents.length) g = Math.max(g, ...parents.map((i) => gen.get(i)! + 1));
      for (const i of known(p.partnerIds)) g = Math.max(g, gen.get(i)!);
      const kids = people.filter((c) => c.parentIds.includes(p.id));
      if (kids.length) g = Math.max(g, Math.min(...kids.map((c) => gen.get(c.id)!)) - 1);
      // A loop in the data (which the form refuses) must not spin forever.
      if (g > people.length) g = people.length;
      if (g !== gen.get(p.id)) { gen.set(p.id, g); moved = true; }
    }
    if (!moved) break;
  }
  return gen;
}

/** Rows for drawing: each generation in order, partners side by side, children under their parents. */
export function rows(people: readonly Person[]): Person[][] {
  const gen = generations(people), out: Person[][] = [];
  const depth = Math.max(-1, ...gen.values());
  const place = new Map<string, number>();
  for (let g = 0; g <= depth; g++) {
    const here = people.filter((p) => gen.get(p.id) === g);
    const key = (p: Person) => { const at = p.parentIds.map((i) => place.get(i)).filter((n) => n !== undefined) as number[]; return at.length ? Math.min(...at) : Number.MAX_SAFE_INTEGER; };
    here.sort((a, b) => key(a) - key(b) || (a.born ?? 9999) - (b.born ?? 9999) || a.name.localeCompare(b.name));
    const row: Person[] = [], seen = new Set<string>();
    // Someone who married in has no parents here; they are placed beside their partner, not at the end of the row.
    for (const p of [...here.filter((x) => key(x) !== Number.MAX_SAFE_INTEGER), ...here]) {
      if (seen.has(p.id)) continue;
      row.push(p); seen.add(p.id);
      for (const q of here) if (!seen.has(q.id) && p.partnerIds.includes(q.id)) { row.push(q); seen.add(q.id); }
    }
    row.forEach((p, i) => place.set(p.id, g * 1000 + i));
    out.push(row);
  }
  return out;
}

/** What the relative form holds, as the text and choices the person made. */
export type PersonDraft = { name: string; born: string; died: string; birthplace: string; livesIn: string; story: string; tone: string; parentA: string; parentB: string; partner: string; memberId: string;
  /** Partners beyond the first, as ids joined by commas. The form edits one partner; these are carried through untouched. */
  otherPartners: string };
export const emptyPerson: PersonDraft = { name: "", born: "", died: "", birthplace: "", livesIn: "", story: "", tone: "", parentA: "", parentB: "", partner: "", memberId: "", otherPartners: "" };
export const personDraft = (p: Person): PersonDraft => ({
  name: p.name, born: p.born ? String(p.born) : "", died: p.died ? String(p.died) : "", birthplace: p.birthplace ?? "", livesIn: p.livesIn ?? "", story: p.story ?? "", tone: p.tone ?? "",
  parentA: p.parentIds[0] ?? "", parentB: p.parentIds[1] ?? "", partner: p.partnerIds[0] ?? "", memberId: p.memberId ?? "", otherPartners: p.partnerIds.slice(1).join(","),
});
export type PersonErrors = Partial<Record<keyof PersonDraft, string>>;
export const STORY_LIMIT = 1200;

/**
 * `selfId` is the relative being edited. `asParentOf` is the child a new relative is being added as a parent of:
 * that child and everyone below them are then this person's descendants too, before anything is saved.
 */
export function validatePerson(d: PersonDraft, people: readonly Person[], selfId?: string, thisYear = new Date().getFullYear(), asParentOf?: string): PersonErrors {
  const e: PersonErrors = {}, map = byId(people);
  const year = (v: string) => (v.trim() ? Number(v.trim()) : undefined);
  const okYear = (n: number | undefined) => n === undefined || (Number.isInteger(n) && n >= 1700 && n <= thisYear);
  const born = year(d.born), died = year(d.died);
  if (!d.name.trim()) e.name = "Enter a name"; else if (d.name.trim().length > 80) e.name = "Keep the name under 80 characters";
  if (!okYear(born)) e.born = `Enter a year between 1700 and ${thisYear}`;
  if (!okYear(died)) e.died = `Enter a year between 1700 and ${thisYear}`;
  else if (born !== undefined && died !== undefined && okYear(born) && died < born) e.died = "This is before the year of birth";
  if (d.story.trim().length > STORY_LIMIT) e.story = `Keep the story under ${STORY_LIMIT} characters`;
  if (d.birthplace.trim().length > 80) e.birthplace = "Keep this under 80 characters";
  if (d.livesIn.trim().length > 80) e.livesIn = "Keep this under 80 characters";

  const below = selfId ? descendants(people, selfId) : new Set<string>();
  if (asParentOf && map.has(asParentOf)) { below.add(asParentOf); for (const id of descendants(people, asParentOf)) below.add(id); }
  // A parent is born before every one of their children: the ones already recorded, and the one they are being added for.
  const children = people.filter((p) => (selfId !== undefined && p.parentIds.includes(selfId)) || p.id === asParentOf);
  const older = born !== undefined && okYear(born) ? children.filter((c) => c.born !== undefined && c.born <= born).sort((a, b) => a.born! - b.born!)[0] : undefined;
  if (older && !e.born) e.born = `${older.name} is their child and was born in ${older.born}. A parent is born before their child.`;
  const parent = (key: "parentA" | "parentB") => {
    const id = d[key]; if (!id) return;
    const p = map.get(id);
    if (!p) e[key] = "This relative is no longer in the tree";
    else if (id === selfId) e[key] = "A person cannot be their own parent";
    else if (below.has(id)) e[key] = `${p.name} is descended from this person, so cannot also be their parent`;
    else if (born !== undefined && p.born !== undefined && p.born >= born) e[key] = `${p.name} was born in ${p.born}, which is not before ${born}`;
  };
  parent("parentA"); parent("parentB");
  if (d.parentA && d.parentA === d.parentB && !e.parentB) e.parentB = "Choose a different person for the second parent";
  if (d.partner) {
    const p = map.get(d.partner);
    if (!p) e.partner = "This relative is no longer in the tree";
    else if (d.partner === selfId) e.partner = "A person cannot be their own partner";
    else if (d.partner === d.parentA || d.partner === d.parentB || below.has(d.partner)) e.partner = `${p.name} is this person's parent or descendant`;
  }
  if (d.memberId && people.some((p) => p.id !== selfId && p.memberId === d.memberId)) e.memberId = "That profile is already linked to another relative";
  return e;
}

export function personFields(d: PersonDraft): NewPerson {
  const text = (v: string) => v.trim().replace(/\s+/g, " ") || undefined, year = (v: string) => (v.trim() ? Number(v.trim()) : undefined);
  return {
    name: text(d.name) ?? "", born: year(d.born), died: year(d.died), birthplace: text(d.birthplace), livesIn: text(d.livesIn), story: d.story.trim() || undefined,
    tone: d.tone || undefined, memberId: d.memberId || undefined, parentIds: [...new Set([d.parentA, d.parentB].filter(Boolean))], partnerIds: [...new Set([d.partner, ...d.otherPartners.split(",")].filter(Boolean))],
  };
}

/**
 * Works out every record that must be written to save one person: the person themselves, each partner
 * gained or lost (a partnership is always recorded on both sides), and a child when adding a parent for them.
 */
export function savePerson(people: readonly Person[], id: string, fields: NewPerson, addAsParentOf?: string): Person[] {
  const target: Person = { ...fields, id };
  const changed: Person[] = [target];
  for (const q of people) {
    if (q.id === id) continue;
    let next = q;
    const should = fields.partnerIds.includes(q.id), has = q.partnerIds.includes(id);
    if (should && !has) next = { ...next, partnerIds: [...next.partnerIds, id] };
    if (!should && has) next = { ...next, partnerIds: next.partnerIds.filter((x) => x !== id) };
    if (q.id === addAsParentOf && !q.parentIds.includes(id) && q.parentIds.length < 2) next = { ...next, parentIds: [...next.parentIds, id] };
    if (next !== q) changed.push(next);
  }
  return changed;
}

/** The records that still point at a person being removed, with that link taken out. */
export function unlinkPerson(people: readonly Person[], id: string): Person[] {
  return people.filter((p) => p.id !== id && (p.parentIds.includes(id) || p.partnerIds.includes(id)))
    .map((p) => ({ ...p, parentIds: p.parentIds.filter((x) => x !== id), partnerIds: p.partnerIds.filter((x) => x !== id) }));
}

export const years = (p: Pick<Person, "born" | "died">) => (p.born && p.died ? `${p.born} to ${p.died}` : p.died ? `d. ${p.died}` : p.born ? `b. ${p.born}` : "Dates unknown");

/** A row's name from where it sits relative to you (0 is your own generation). */
export function generationLabel(offset: number | undefined, index: number): string {
  if (offset === undefined) return "Generation " + (index + 1);
  if (offset <= -3) return offset === -3 ? "Great-grandparents" : "Ancestors";
  return ({ "-2": "Grandparents", "-1": "Parents, aunts, uncles", "0": "Our generation", "1": "The little ones", "2": "Grandchildren" } as Record<string, string>)[String(offset)] ?? "Descendants";
}
