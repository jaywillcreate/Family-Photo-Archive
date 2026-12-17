/** How much room the browser gives the site, and whether it has promised to keep what is stored. */

export const sizeLabel = (n: number) => (n >= 1024 ** 3 ? (n / 1024 ** 3).toFixed(1) + " GB" : n >= 1024 ** 2 ? (n / 1024 ** 2).toFixed(1) + " MB" : Math.max(0, Math.round(n / 1024)) + " KB");

export type Space = { usage: number; quota: number; free: number; kept: boolean };

/** Undefined when the browser will not say. */
export async function space(): Promise<Space | undefined> {
  try {
    if (typeof navigator === "undefined" || !navigator.storage?.estimate) return undefined;
    const [{ usage = 0, quota = 0 }, kept] = await Promise.all([navigator.storage.estimate(), navigator.storage.persisted?.() ?? Promise.resolve(false)]);
    return quota ? { usage, quota, free: Math.max(0, quota - usage), kept } : undefined;
  } catch { return undefined; }
}
export const spaceLeft = async () => (await space())?.free;

/**
 * Asks the browser to treat the archive as data the person wants kept. Browsers that agree stop clearing it
 * when the disk runs low, and most allow more room. Returns whether it is now kept.
 */
export async function keepSafe(): Promise<boolean> {
  try {
    if (typeof navigator === "undefined" || !navigator.storage?.persist) return false;
    return (await navigator.storage.persisted?.()) || (await navigator.storage.persist());
  } catch { return false; }
}
