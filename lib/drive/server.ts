import type { RemoteListing, RemotePhoto } from "../data/familyAlbum.ts";
import { byName, yearInName } from "../data/familyAlbum.ts";

/**
 * Reads the family's shared Google Drive folder. Runs on the server only: the API key never reaches a browser.
 *
 * With GOOGLE_DRIVE_API_KEY set, it uses the Drive API (files.list), which works for any folder shared as
 * "Anyone with the link". Without a key it falls back to Google's public folder page, which is not a
 * documented interface and can change; set the key for anything you rely on.
 */
export const FOLDER_ID = process.env.GOOGLE_DRIVE_FOLDER_ID || "1V2R3A8WyA1eBvpsLJL9pCa0MdKq2s16Z";
const API = process.env.GOOGLE_DRIVE_API_BASE || "https://www.googleapis.com/drive/v3";
const PUBLIC = process.env.GOOGLE_DRIVE_PUBLIC_BASE || "https://drive.google.com";
const KEY = () => process.env.GOOGLE_DRIVE_API_KEY || "";
const FOLDER_TYPE = "application/vnd.google-apps.folder";
const IMAGE_NAME = /\.(jpe?g|png|webp|gif|heic|heif|tiff?|bmp)$/i;
const MAX_PHOTOS = 2000, MAX_DEPTH = 3, TTL = 10 * 60 * 1000;
export const WIDTHS = [320, 640, 1280, 2000] as const;

export class DriveError extends Error {
  constructor(message: string, readonly status = 502) { super(message); }
}

async function listWithKey(key: string): Promise<RemotePhoto[]> {
  const photos: RemotePhoto[] = [];
  let level = [FOLDER_ID];
  for (let depth = 0; depth <= MAX_DEPTH && level.length && photos.length < MAX_PHOTOS; depth++) {
    const next: string[] = [];
    for (const folder of level) {
      let pageToken = "";
      do {
        const q = new URLSearchParams({
          q: `'${folder}' in parents and trashed = false and (mimeType contains 'image/' or mimeType = '${FOLDER_TYPE}')`,
          fields: "nextPageToken,files(id,name,mimeType,size,imageMediaMetadata(width,height,time))",
          pageSize: "1000", orderBy: "name_natural", supportsAllDrives: "true", includeItemsFromAllDrives: "true", key,
        });
        if (pageToken) q.set("pageToken", pageToken);
        const res = await fetch(`${API}/files?${q}`, { cache: "no-store" });
        if (!res.ok) {
          const why = res.status === 404 ? "Google could not find the folder. Check that it is shared as Anyone with the link."
            : res.status === 403 || res.status === 400 ? "Google refused the request. Check that the Drive API is enabled for the key and that the key may be used from this site."
            : `Google Drive answered with an error (${res.status}).`;
          throw new DriveError(why);
        }
        const body = (await res.json()) as { nextPageToken?: string; files?: { id: string; name: string; mimeType: string; size?: string; imageMediaMetadata?: { width?: number; height?: number; time?: string } }[] };
        for (const f of body.files ?? []) {
          if (f.mimeType === FOLDER_TYPE) { next.push(f.id); continue; }
          const taken = f.imageMediaMetadata?.time?.match(/^(\d{4})/);
          photos.push({ id: f.id, name: f.name, width: f.imageMediaMetadata?.width, height: f.imageMediaMetadata?.height, bytes: f.size ? Number(f.size) : undefined, year: (taken ? Number(taken[1]) : undefined) ?? yearInName(f.name) });
          if (photos.length >= MAX_PHOTOS) break;
        }
        pageToken = body.nextPageToken ?? "";
      } while (pageToken && photos.length < MAX_PHOTOS);
    }
    level = next;
  }
  return photos;
}

const unescapeHtml = (s: string) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** The no-key route: Google's public folder page lists each file as an element with id "entry-<file id>". */
async function listPublicPage(): Promise<RemotePhoto[]> {
  const res = await fetch(`${PUBLIC}/embeddedfolderview?id=${encodeURIComponent(FOLDER_ID)}`, { cache: "no-store", redirect: "follow" });
  const html = res.ok ? await res.text() : "";
  if (!res.ok || /ServiceLogin|accounts\.google\.com\/v3\/signin/.test(html))
    throw new DriveError("The Drive folder is not public. Share it as Anyone with the link, or set GOOGLE_DRIVE_API_KEY.", 503);
  const photos: RemotePhoto[] = [];
  for (const m of html.matchAll(/id="entry-([\w-]{10,})"[\s\S]*?flip-entry-title">([^<]*)</g)) {
    const name = unescapeHtml(m[2]).trim();
    if (IMAGE_NAME.test(name)) photos.push({ id: m[1], name, year: yearInName(name) });
    if (photos.length >= MAX_PHOTOS) break;
  }
  return photos;
}

let cached: { at: number; value: RemoteListing } | undefined;
let pending: Promise<RemoteListing> | undefined;

/** The folder's pictures, remembered for ten minutes so a busy page does not ask Google for every visitor. */
export function listFolder(fresh = false): Promise<RemoteListing> {
  if (!fresh && cached && Date.now() - cached.at < TTL) return Promise.resolve(cached.value);
  pending ??= (async () => {
    const key = KEY();
    const value: RemoteListing = { source: key ? "api" : "public-page", folderId: FOLDER_ID, photos: (key ? await listWithKey(key) : await listPublicPage()).sort(byName) };
    cached = { at: Date.now(), value };
    return value;
  })().finally(() => { pending = undefined; });
  return pending;
}

/** Where Google itself serves a public file's preview. A browser can load this directly. */
export const googleThumb = (id: string, width: number) => `${PUBLIC}/thumbnail?id=${encodeURIComponent(id)}&sz=w${width}`;

const isImage = (r: Response) => r.ok && (r.headers.get("content-type") ?? "").startsWith("image/");
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * One picture from the folder at a set width, fetched by the server so it can be cached at the edge.
 * Google limits how fast one address may ask for previews, and a page of scans asks for many at once,
 * so a refusal is retried once and then reported as "busy": the caller sends the browser to Google instead.
 */
export async function fetchImage(id: string, width: number): Promise<Response> {
  let listed: boolean | undefined;
  try { listed = (await listFolder()).photos.some((p) => p.id === id); } catch { listed = undefined; }
  if (listed === false) throw new DriveError("That picture is not in the family folder.", 404);
  let res = await fetch(googleThumb(id, width), { cache: "no-store", redirect: "follow" });
  if (!isImage(res) && (res.status === 429 || res.status >= 500)) { await pause(400 + Math.random() * 400); res = await fetch(googleThumb(id, width), { cache: "no-store", redirect: "follow" }); }
  const key = KEY();
  if (!isImage(res) && key) {
    // Second route: ask the API for the file's own preview address and request the width from that.
    const meta = await fetch(`${API}/files/${encodeURIComponent(id)}?fields=thumbnailLink&supportsAllDrives=true&key=${encodeURIComponent(key)}`, { cache: "no-store" });
    const link = meta.ok ? ((await meta.json()) as { thumbnailLink?: string }).thumbnailLink : undefined;
    if (link) res = await fetch(link.replace(/=s\d+(-[a-z]+)?$/i, `=w${width}`), { cache: "no-store" });
  }
  if (!isImage(res)) throw new DriveError("Google Drive did not return the picture to the server.", 503);
  return res;
}
