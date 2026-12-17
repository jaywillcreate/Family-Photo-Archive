/** Work done in the browser before a photo leaves the device: fingerprint, size, thumbnail and date. */
export const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/tiff", "image/gif", "image/svg+xml"];
/** The largest single file. Keep in step with the bucket limit in supabase/migrations/0004_tree_and_limits.sql. */
export const MAX_BYTES = 5 * 1024 ** 3;
export const MAX_LABEL = "5 GB";
/** Above this a file is fingerprinted from samples: reading several gigabytes into memory at once would crash the tab. */
const WHOLE_FILE_LIMIT = 256 * 1024 ** 2, SAMPLE = 4 * 1024 ** 2;

export async function sha256(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * The file's fingerprint, used to skip exact copies. Small files are hashed whole. Large ones are hashed
 * from their size plus the first, middle and last 4 MB, which tells real files apart without loading them whole.
 */
export async function fingerprint(file: Blob): Promise<string> {
  if (file.size <= WHOLE_FILE_LIMIT) return sha256(file);
  const mid = Math.floor(file.size / 2 - SAMPLE / 2);
  const parts = [file.slice(0, SAMPLE), file.slice(mid, mid + SAMPLE), file.slice(file.size - SAMPLE), new Blob([String(file.size)])];
  return "s" + (await sha256(new Blob(parts)));
}

/** Year the picture was taken, from the JPEG's EXIF DateTimeOriginal, if it has one. */
export async function exifYear(file: Blob): Promise<number | undefined> {
  if (file.type !== "image/jpeg") return undefined;
  const v = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return undefined;
  let o = 2;
  while (o + 4 < v.byteLength) {
    const marker = v.getUint16(o), size = v.getUint16(o + 2);
    if (marker === 0xffe1 && v.getUint32(o + 4) === 0x45786966) {
      const t = o + 10, le = v.getUint16(t) === 0x4949;
      const u16 = (p: number) => v.getUint16(p, le), u32 = (p: number) => v.getUint32(p, le);
      const find = (ifd: number, tag: number) => {
        const n = u16(ifd);
        for (let i = 0; i < n; i++) { const e = ifd + 2 + i * 12; if (e + 12 > v.byteLength) return; if (u16(e) === tag) return e; }
      };
      const sub = find(t + u32(t + 4), 0x8769); if (!sub) return undefined;
      const dt = find(t + u32(sub + 8), 0x9003); if (!dt) return undefined;
      const at = t + u32(dt + 8); let s = "";
      for (let i = 0; i < 4 && at + i < v.byteLength; i++) s += String.fromCharCode(v.getUint8(at + i));
      const year = Number(s); return year > 1800 && year < 2200 ? year : undefined;
    }
    if ((marker & 0xff00) !== 0xff00) break;
    o += 2 + size;
  }
  return undefined;
}

/** Decodes the image once to read its size and draw a small WebP for grids. Falls back to the original if the browser cannot decode it (HEIC, TIFF). */
export async function thumbnail(file: Blob, edge = 640): Promise<{ thumb: Blob; width: number; height: number }> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, edge / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
    const thumb = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.82));
    const out = { thumb: thumb ?? file, width: bmp.width, height: bmp.height }; bmp.close(); return out;
  } catch { return { thumb: file, width: 0, height: 0 }; }
}

export const titleFromName = (name: string) => name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim() || "Untitled";

/**
 * A square profile picture, cropped from the middle and small enough to keep with the profile itself.
 * Throws when the browser cannot read the file as a picture.
 */
export async function avatarDataUrl(file: Blob, edge = 256): Promise<string> {
  if (file.size > 25 * 1024 * 1024) throw new Error("Choose a picture smaller than 25 MB");
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch { throw new Error("This file could not be read as a picture. Try a JPEG or PNG."); }
  const side = Math.min(bmp.width, bmp.height), size = Math.min(edge, side);
  const canvas = document.createElement("canvas"); canvas.width = size; canvas.height = size;
  canvas.getContext("2d")!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  bmp.close();
  const webp = canvas.toDataURL("image/webp", 0.85);
  // Browsers that cannot write WebP answer with a PNG; a JPEG is far smaller for a photo.
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.85);
}
