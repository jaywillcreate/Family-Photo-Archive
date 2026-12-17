import type { Member, Photo } from "./types.ts";

export const MEMBERS: Member[] = [
  { id: "nk", name: "Nalini Khan", initials: "NK", role: "owner", tone: "hibiscus", branch: "Khan, Toronto", livesIn: "Toronto", born: 1984, bio: "Keeper of the albums. I started scanning Nani's photos in 2024 so the cousins could all see them." },
  { id: "rp", name: "Rajendra Persaud", initials: "RP", role: "admin", branch: "Persaud, Queens", livesIn: "Richmond Hill, Queens", born: 1958, bio: "Born in Port Mourant. I can put a name to most faces from before 1971." },
  { id: "dr", name: "Devika Ramnarine", initials: "DR", role: "editor", tone: "sun", branch: "Ramnarine, Georgetown", livesIn: "Georgetown" },
  { id: "ik", name: "Imran Khan", initials: "IK", role: "contributor", tone: "ink", branch: "Khan, Toronto", livesIn: "Toronto" },
  { id: "as", name: "Asha Singh", initials: "AS", role: "viewer", tone: "neutral", branch: "Singh, London", livesIn: "London" },
];
export const PEOPLE = ["Savitri Persaud", "Hari Persaud", "Rajendra Persaud", "Anjali Khan", "Omar Khan", "Devika Ramnarine", "Nalini Khan", "Imran Khan", "Asha Singh", "Maya Khan"];

const p = (id: string, title: string, place: string, takenYear: number | undefined, uploadedBy: string, people: string[], needsReview = false): Photo => ({
  id, title, place, takenYear, uploadedBy, people, needsReview, folder: "Berbice, 1958 to 1971", createdAt: Date.UTC(2026, 10, 1) + id.length * 1000,
  bytes: 0, width: 800, height: 600, hash: "seed-" + id, favouriteBy: [], src: `/pictures/${id}.svg`,
});
/** Placeholder pictures so the site is not empty before anyone uploads. */
export const SEED_PHOTOS: Photo[] = [
  p("boat", "Nani on the stelling", "New Amsterdam", 1962, "rp", ["Savitri Persaud", "Hari Persaud"]),
  p("market", "Market day", "New Amsterdam", 1963, "rp", ["Savitri Persaud"]),
  p("portrait", "Nani", "Port Mourant", 1962, "dr", ["Savitri Persaud"]),
  p("house", "The house on Main Street", "Port Mourant", 1958, "rp", []),
  p("family", "Aja and Ajee", "", undefined, "ik", [], true),
  p("falls", "Kaieteur", "Potaro River", 2016, "nk", ["Nalini Khan"]),
  p("shore", "Diwali evening", "Richmond Hill", 2004, "ik", ["Anjali Khan"]),
  p("portrait2", "Nana in uniform", "Georgetown", 1960, "dr", ["Hari Persaud"]),
];
