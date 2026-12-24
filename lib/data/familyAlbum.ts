import type { Album, Photo } from "./types.ts";

/** One picture in the shared Google Drive folder, as the site's own listing route returns it. */
export type RemotePhoto = { id: string; name: string; width?: number; height?: number; bytes?: number; year?: number };
export type RemoteListing = { source: "api" | "public-page"; folderId: string; photos: RemotePhoto[] };

export const FAMILY_ALBUM_TITLE = "Family Album";
export const FAMILY_ALBUM_STORY = "Scans from the family's shared Google Drive folder. Open a photo and choose That's me to add it to your profile.";
export const FAMILY_ALBUM_FOLDER = "Family Album";
const IMG = "/api/family-album/img/";

/** A Drive picture is kept in the archive as a photo record that points at the folder, not as a copy. */
export const linkedHash = (driveId: string) => "drive:" + driveId;
export const linkedSrc = (driveId: string) => IMG + encodeURIComponent(driveId);
export const isLinked = (p: Pick<Photo, "hash">) => p.hash.startsWith("drive:");
/** The address to show for a photo that has `src`: linked pictures come in two sizes, plain files in one. */
/** File names in the order a person expects: page 2 before page 10. */
export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "en", { numeric: true, sensitivity: "base" });
export const sized = (src: string, size: "thumb" | "full") => (src.startsWith(IMG) ? `${src}?w=${size === "thumb" ? 640 : 2000}` : src);

/** Scanner apps name files by when the scan was made ("Scan Dec 12, 2026 at 12.13 PM page 4.jpg"), which says nothing about the photo. */
const scannerName = (fileName: string) => /^(scan|scanned|img|image|doc|document|camscanner|adobe scan)\b/i.test(fileName.trim()) || /\b\d{1,2}[.:]\d{2}\s?(am|pm)\b/i.test(fileName);
export function titleOf(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, "");
  if (scannerName(fileName)) { const page = base.match(/\bpage\s*(\d+)\s*$/i); return page ? `Scan, page ${Number(page[1])}` : "Scan"; }
  return base.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim() || "Untitled";
}
/** A year written in the file name, such as "Wedding 1974.jpg". Scans rarely carry a date any other way. */
export function yearInName(fileName: string, thisYear = new Date().getFullYear()): number | undefined {
  if (scannerName(fileName)) return undefined;
  const found = fileName.replace(/\.[^.]+$/, "").match(/(?<!\d)(18[5-9]\d|19\d\d|20\d\d)(?!\d)/);
  const y = found ? Number(found[1]) : undefined;
  return y && y <= thisYear ? y : undefined;
}

/**
 * Works out what a sync has to do: which Drive pictures have no record yet, and which records are
 * missing from the album. Pictures removed from the folder are left alone, so tags and comments on them survive.
 */
export function planSync(remote: readonly RemotePhoto[], photos: readonly Pick<Photo, "id" | "hash">[], album?: Pick<Album, "photoIds">, skip: ReadonlySet<string> = new Set()) {
  const have = new Map(photos.map((p) => [p.hash, p.id]));
  const seen = new Set<string>();
  const unique = remote.filter((r) => r.id && !skip.has(r.id) && !seen.has(r.id) && seen.add(r.id));
  const toLink = unique.filter((r) => !have.has(linkedHash(r.id)));
  const inAlbum = new Set(album?.photoIds ?? []);
  const toAdd = unique.map((r) => have.get(linkedHash(r.id))).filter((id): id is string => !!id && !inAlbum.has(id));
  return { toLink, toAdd };
}

/**
 * A scanned album has empty pages and the backs of pages. `mean` is the picture's average brightness (0 to 255)
 * and `spread` how much it varies. A blank page is one flat tone, nearly white or nearly black (albums have black pages too).
 * In the family's folder the blanks measured a spread of 0 to 11 and every real page 29 or more.
 */
export const looksBlank = (mean: number, spread: number) => spread < 16 && (mean > 235 || mean < 30);
/** The Drive file id a linked photo points at. */
export const driveIdOf = (p: Pick<Photo, "hash">) => p.hash.slice("drive:".length);
