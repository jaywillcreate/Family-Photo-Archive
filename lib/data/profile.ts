import type { Member, NewMember } from "./types.ts";

/** Avatar colours from the design system. The empty tone is the default forest. */
export const TONES = [
  { id: "", label: "Forest" }, { id: "sun", label: "Sun" }, { id: "hibiscus", label: "Hibiscus" },
  { id: "ember", label: "Ember" }, { id: "ink", label: "Ink" }, { id: "neutral", label: "Sand" },
] as const;

export const LIMITS = { name: 80, branch: 80, livesIn: 80, email: 254, bio: 600 } as const;

/** "Nalini Khan" gives "NK"; a single name gives its first two letters. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const letters = words.length === 1 ? [...words[0]].slice(0, 2) : [[...words[0]][0], [...words[words.length - 1]][0]];
  return letters.join("").toUpperCase();
}

/** What the profile form holds: every field as the text the person typed. */
export type ProfileDraft = { name: string; email: string; branch: string; livesIn: string; born: string; bio: string; tone: string; avatar: string };
export const emptyDraft: ProfileDraft = { name: "", email: "", branch: "", livesIn: "", born: "", bio: "", tone: "", avatar: "" };
export const draftOf = (m: Member): ProfileDraft => ({
  name: m.name, email: m.email ?? "", branch: m.branch ?? "", livesIn: m.livesIn ?? "", born: m.born ? String(m.born) : "", bio: m.bio ?? "", tone: m.tone ?? "", avatar: m.avatar ?? "",
});

export type ProfileErrors = Partial<Record<keyof ProfileDraft, string>>;

/**
 * Checks a draft against the other profiles. `selfId` is the profile being edited, so its own
 * name and email are not counted as taken.
 */
export function validateProfile(draft: ProfileDraft, others: readonly Member[], selfId?: string, thisYear = new Date().getFullYear()): ProfileErrors {
  const errors: ProfileErrors = {};
  const name = draft.name.trim().replace(/\s+/g, " "), email = draft.email.trim().toLowerCase();
  const rest = others.filter((m) => m.id !== selfId);
  if (!name) errors.name = "Enter a name";
  else if (name.length > LIMITS.name) errors.name = `Keep the name under ${LIMITS.name} characters`;
  else if (rest.some((m) => m.name.trim().toLowerCase() === name.toLowerCase())) errors.name = "Someone in the archive already has this name";
  if (email) {
    if (email.length > LIMITS.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter an email address like name@example.com";
    else if (rest.some((m) => m.email?.toLowerCase() === email)) errors.email = "Another profile already uses this email";
  }
  if (draft.born.trim()) {
    const y = Number(draft.born.trim());
    if (!Number.isInteger(y) || y < 1850 || y > thisYear) errors.born = `Enter a year between 1850 and ${thisYear}`;
  }
  if (draft.branch.trim().length > LIMITS.branch) errors.branch = `Keep this under ${LIMITS.branch} characters`;
  if (draft.livesIn.trim().length > LIMITS.livesIn) errors.livesIn = `Keep this under ${LIMITS.livesIn} characters`;
  if (draft.bio.trim().length > LIMITS.bio) errors.bio = `Keep this under ${LIMITS.bio} characters`;
  if (draft.tone && !TONES.some((t) => t.id === draft.tone)) errors.tone = "Choose one of the colours";
  return errors;
}

/** Turns a checked draft into the fields a store saves. Empty text becomes "not set". */
export function profileFields(draft: ProfileDraft): Omit<NewMember, "role"> {
  const text = (v: string) => v.trim().replace(/\s+/g, " ") || undefined;
  return {
    name: text(draft.name) ?? "", email: draft.email.trim().toLowerCase() || undefined, branch: text(draft.branch), livesIn: text(draft.livesIn),
    born: draft.born.trim() ? Number(draft.born.trim()) : undefined, bio: draft.bio.trim() || undefined, tone: draft.tone || undefined, avatar: draft.avatar || undefined,
  };
}
