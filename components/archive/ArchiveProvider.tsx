"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Icon from "@/components/Icon";
import { can as roleCan, type Capability } from "@/lib/permissions";
import type { ArchiveStore, ChangeTable, Member, Photo } from "@/lib/data/types";
import { UploadQueue } from "@/lib/upload/queue";

type Ctx = { store: ArchiveStore; queue: UploadQueue; me: Member; members: Member[]; setMe: (id: string) => void; can: (c: Capability, photo?: Photo) => boolean };
type Status = { state: "opening" | "ready" | "failed"; reason?: string; retry: () => void };
const ArchiveContext = createContext<Ctx | null>(null);
const StatusContext = createContext<Status>({ state: "opening", retry: () => {} });
const FOLDER = "Berbice, 1958 to 1971";

/**
 * Opens the archive once for the whole site and keeps the list of profiles current.
 * Children always render: screens that need the archive sit inside an <ArchiveGate>,
 * and the rest (the header, the static pages) use `useArchiveMaybe` and cope while it opens.
 */
export function ArchiveProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<ArchiveStore | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [meId, setMeId] = useState<string | null>(null);
  const [failure, setFailure] = useState<string>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true, off = () => {};
    setFailure(undefined);
    (async () => {
      try {
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, family = process.env.NEXT_PUBLIC_FAMILY_ID;
        const s: ArchiveStore = url && key && family
          ? new (await import("@/lib/data/supabase")).SupabaseStore(url, key, family)
          : new (await import("@/lib/data/local")).LocalStore();
        await s.ready();
        const first = await s.listMembers();
        if (!live) return;
        if (first.length === 0) throw new Error("The archive has no profiles yet. Add the first Owner in the database, then reload.");
        let saved: string | null = null;
        try { saved = localStorage.getItem("fpa-me"); } catch {}
        setMembers(first); setMeId(saved); setStore(s);
        off = s.subscribe((t) => { if (t === "members") s.listMembers().then((m) => live && m.length && setMembers(m)).catch(() => {}); });
      } catch (e) {
        if (live) setFailure(e instanceof Error && e.message ? e.message : "The archive could not be opened");
      }
    })();
    return () => { live = false; off(); };
  }, [attempt]);

  // The profile in use: the saved one if it still exists, otherwise the first (the longest-standing Owner in the sample data).
  const me = members.find((m) => m.id === meId) ?? members[0];
  const meRef = useRef("");
  if (me) meRef.current = me.id;
  const queue = useMemo(() => (store ? new UploadQueue(store, () => ({ memberId: meRef.current, folder: FOLDER })) : null), [store]);
  const setMe = useCallback((id: string) => { setMeId(id); try { localStorage.setItem("fpa-me", id); } catch {} }, []);
  const can = useCallback((c: Capability, photo?: Photo) => (me ? roleCan(me.role, c, { ownsTarget: photo ? photo.uploadedBy === me.id : undefined }) : false), [me]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const value = useMemo(() => (store && queue && me ? { store, queue, me, members, setMe, can } : null), [store, queue, me, members, setMe, can]);
  const status = useMemo<Status>(() => ({ state: value ? "ready" : failure ? "failed" : "opening", reason: failure, retry }), [value, failure, retry]);
  return <StatusContext.Provider value={status}><ArchiveContext.Provider value={value}>{children}</ArchiveContext.Provider></StatusContext.Provider>;
}

/** The archive, for screens inside an <ArchiveGate>. */
export function useArchive() {
  const ctx = useContext(ArchiveContext);
  if (!ctx) throw new Error("useArchive needs an open archive: wrap the screen in <ArchiveGate>");
  return ctx;
}
/** The archive, or null while it is still opening. For pieces that show on every page. */
export const useArchiveMaybe = () => useContext(ArchiveContext);

/** Holds a screen back until the archive is open, and says plainly when it cannot be opened. */
export function ArchiveGate({ children }: { children: React.ReactNode }) {
  const { state, reason, retry } = useContext(StatusContext);
  if (state === "ready") return <>{children}</>;
  if (state === "failed") return (
    <section style={{ padding: "var(--space-7) var(--gutter)", flex: 1 }}>
      <div className="fpa-empty" role="alert" style={{ maxWidth: 560, margin: "0 auto" }}>
        <span className="fpa-empty__mark" style={{ background: "var(--hibiscus)", color: "var(--on-hibiscus)" }}><Icon name="alert" className="fpa-icon--xl" /></span>
        <div className="fpa-empty__title">The archive did not open</div>
        <p>{reason}</p>
        <p>Private browsing windows and strict privacy settings can block the storage this site uses.</p>
        <button className="fpa-btn fpa-btn--ink" onClick={retry}><Icon name="restore" />Try again</button>
      </div>
    </section>
  );
  return (
    <section role="status" aria-label="Opening the archive" style={{ padding: "var(--space-6) var(--gutter)", display: "flex", flexDirection: "column", gap: "var(--space-4)", flex: 1 }}>
      <div className="fpa-skel" style={{ height: 180 }} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "var(--space-3)" }}>
        {Array.from({ length: 8 }, (_, i) => <div key={i} className="fpa-skel" style={{ aspectRatio: "4 / 3" }} />)}
      </div>
      <span className="fpa-sr">Opening the archive</span>
    </section>
  );
}

/** Loads something from the store and reloads it whenever one of the named tables changes anywhere. */
export function useLive<T>(load: (s: ArchiveStore) => Promise<T>, tables: ChangeTable[], deps: unknown[] = []): T | undefined {
  const { store } = useArchive();
  const [value, setValue] = useState<T>();
  useEffect(() => {
    let live = true;
    const run = () => load(store).then((v) => live && setValue(v)).catch(() => {});
    run();
    const off = store.subscribe((t) => { if (tables.includes(t)) run(); });
    return () => { live = false; off(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, ...deps]);
  return value;
}

export function useQueue() {
  const { queue } = useArchive();
  return useSyncExternalStore((l) => queue.subscribe(l), () => queue.items, () => queue.items);
}

/** Tells everyone where you are every few seconds and returns who else is there. */
export function usePresence(where: string): Member[] {
  const { store, me, members } = useArchive();
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    const beat = () => { store.announce(me.id, where); setIds(store.others(where, me.id).map((p) => p.memberId)); };
    beat(); const t = setInterval(beat, 3000);
    const off = store.subscribe((tb) => { if (tb === "presence") setIds(store.others(where, me.id).map((p) => p.memberId)); });
    return () => { clearInterval(t); off(); };
  }, [store, me.id, where]);
  return members.filter((m) => ids.includes(m.id));
}

export function PhotoImage({ photo, size = "thumb", alt, style }: { photo: Photo; size?: "thumb" | "full"; alt?: string; style?: React.CSSProperties }) {
  const { store } = useArchive();
  const [url, setUrl] = useState("");
  const [broken, setBroken] = useState(false);
  useEffect(() => { let live = true; setBroken(false); store.photoUrl(photo, size).then((u) => live && setUrl(u)).catch(() => live && setBroken(true)); return () => { live = false; }; }, [store, photo, size]);
  if (!url || broken) return <div className={"fpa-ph" + (broken ? "" : " fpa-skel")} data-tone="stage" style={{ width: "100%", aspectRatio: "4 / 3", display: "grid", placeItems: "center", ...style }}>{broken ? <Icon name="photo" /> : null}</div>;
  // Signed and object URLs cannot go through the Next image optimiser, so a plain img with lazy loading is used.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt ?? photo.title} referrerPolicy="no-referrer" loading="lazy" decoding="async" onError={() => setBroken(true)} style={{ display: "block", width: "100%", aspectRatio: "4 / 3", objectFit: "cover", background: "var(--stage)", ...style }} />;
}

export function Avatar({ member, small, size }: { member: Pick<Member, "name" | "initials" | "tone" | "avatar">; small?: boolean; size?: "sm" | "lg" | "xl" }) {
  const s = size ?? (small ? "sm" : undefined);
  return (
    <span className={"fpa-avatar" + (s ? " fpa-avatar--" + s : "")} data-tone={member.tone || undefined} title={member.name}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {member.avatar ? <img src={member.avatar} alt="" /> : member.initials}
    </span>
  );
}

/** Someone whose profile has been removed still has their name on old uploads and comments. */
export const FORMER_MEMBER = "A former member";
