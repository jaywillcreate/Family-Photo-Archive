import type { Album, Member, Person, Photo } from "./types.ts";

export const MEMBERS: Member[] = [
  { id: "nk", name: "Nalini Khan", initials: "NK", role: "owner", tone: "hibiscus", branch: "Khan, Toronto", livesIn: "Toronto", born: 1990, bio: "Keeper of the albums. I started scanning Nani's photos in 2024 so the cousins could all see them." },
  { id: "rp", name: "Rajendra Persaud", initials: "RP", role: "admin", branch: "Persaud, Queens", livesIn: "Richmond Hill, Queens", born: 1955, bio: "Born in Port Mourant. I can put a name to most faces from before 1971." },
  { id: "dr", name: "Devika Ramnarine", initials: "DR", role: "editor", tone: "sun", branch: "Ramnarine, Georgetown", livesIn: "Georgetown" },
  { id: "ik", name: "Imran Khan", initials: "IK", role: "contributor", tone: "ink", branch: "Khan, Toronto", livesIn: "Toronto" },
  { id: "as", name: "Asha Singh", initials: "AS", role: "viewer", tone: "neutral", branch: "Singh, London", livesIn: "London" },
];
/** The sample family tree. Ids match the sample profiles where a relative has one. */
export const SEED_PEOPLE: Person[] = [
  { id: "sp", name: "Savitri Persaud", born: 1931, died: 2014, birthplace: "Port Mourant, Berbice", tone: "sun", parentIds: [], partnerIds: ["hp"], story: "Nani. She kept the photographs in a biscuit tin and knew the name of everyone in them." },
  { id: "hp", name: "Hari Persaud", born: 1927, died: 1999, birthplace: "Port Mourant, Berbice", parentIds: [], partnerIds: ["sp"] },
  { id: "rp", name: "Rajendra Persaud", born: 1955, birthplace: "Port Mourant, Berbice", livesIn: "Richmond Hill, Queens", parentIds: ["sp", "hp"], partnerIds: [], memberId: "rp" },
  { id: "ak", name: "Anjali Khan", born: 1961, birthplace: "New Amsterdam, Berbice", livesIn: "Toronto", tone: "hibiscus", parentIds: ["sp", "hp"], partnerIds: ["ok"] },
  { id: "ok", name: "Omar Khan", born: 1959, livesIn: "Toronto", tone: "ink", parentIds: [], partnerIds: ["ak"] },
  { id: "dr", name: "Devika Ramnarine", born: 1964, livesIn: "Georgetown", tone: "sun", parentIds: ["sp", "hp"], partnerIds: [], memberId: "dr" },
  { id: "nk", name: "Nalini Khan", born: 1990, livesIn: "Toronto", tone: "hibiscus", parentIds: ["ak", "ok"], partnerIds: [], memberId: "nk" },
  { id: "ik", name: "Imran Khan", born: 1993, livesIn: "Toronto", tone: "ink", parentIds: ["ak", "ok"], partnerIds: [], memberId: "ik" },
  { id: "mk", name: "Maya Khan", born: 2021, livesIn: "Toronto", tone: "sun", parentIds: ["nk"], partnerIds: [] },
];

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

/** Sample albums. The first keeps the address the site has always linked to. */
export const SEED_ALBUMS: Album[] = [
  { id: "berbice-before-we-left", title: "Berbice, before we left", story: "Nani kept every print in a biscuit tin under the bed. These are the ones from before we left.", coverId: "boat", photoIds: ["house", "portrait2", "boat", "portrait", "market", "family"], createdBy: "rp", createdAt: Date.UTC(2024, 2, 4) },
  { id: "festivals-and-homecomings", title: "Festivals and homecomings", story: "Diwali in Richmond Hill, and the first trip back to see Kaieteur.", coverId: "shore", photoIds: ["shore", "falls"], createdBy: "nk", createdAt: Date.UTC(2024, 5, 9) },
];
