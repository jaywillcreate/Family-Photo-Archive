"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { can as roleCan, type Capability } from "@/lib/permissions";
import { MEMBERS } from "@/lib/data/seed";
import type { ArchiveStore, ChangeTable, Member, Photo } from "@/lib/data/types";
import { UploadQueue } from "@/lib/upload/queue";

type Ctx = { store: ArchiveStore; queue: UploadQueue; me: Member; members: Member[]; setMe: (id: string) => void; can: (c: Capability, photo?: Photo) => boolean };
const ArchiveContext = createContext<Ctx | null>(null);
const FOLDER = "Berbice, 1958 to 1971";

export function ArchiveProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<ArchiveStore | null>(null);
  const [members, setMembers] = useState<Member[]>(MEMBERS);
  const [meId, setMeId] = useState("nk");

  useEffect(() => {
    let live = true;
    (async () => {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, family = process.env.NEXT_PUBLIC_FAMILY_ID;
      const s: ArchiveStore = url && key && family
        ? new (await import("@/lib/data/supabase")).SupabaseStore(url, key, family)
        : new (await import("@/lib/data/local")).LocalStore();
      if (!live) return;
      const load = () => s.listMembers().then((m) => live && m.length && setMembers(m)).catch(() => {});
      setStore(s); load(); s.subscribe((t) => { if (t === "members") load(); });
    })();
    try { const saved = localStorage.getItem("fpa-me"); if (saved) setMeId(saved); } catch {}
    return () => { live = false; };
  }, []);

  const me = members.find((m) => m.id === meId) ?? members[0];
  const queue = useMemo(() => (store ? new UploadQueue(store, () => ({ memberId: meRef.id, folder: FOLDER })) : null), [store]);
  meRef.id = me.id;
  const setMe = useCallback((id: string) => { setMeId(id); try { localStorage.setItem("fpa-me", id); } catch {} }, []);
  const can = useCallback((c: Capability, photo?: Photo) => roleCan(me.role, c, { ownsTarget: photo ? photo.uploadedBy === me.id : undefined }), [me]);

  if (!store || !queue) return <div style={{ padding: "var(--space-7) var(--gutter)" }} role="status">Opening the archive</div>;
  return <ArchiveContext.Provider value={{ store, queue, me, members, setMe, can }}>{children}</ArchiveContext.Provider>;
}
const meRef = { id: "nk" };

export function useArchive() {
  const ctx = useContext(ArchiveContext);
  if (!ctx) throw new Error("useArchive needs an ArchiveProvider above it");
  return ctx;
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
  useEffect(() => { let live = true; store.photoUrl(photo, size).then((u) => live && setUrl(u)); return () => { live = false; }; }, [store, photo, size]);
  if (!url) return <div className="fpa-ph" data-tone="stage" style={{ width: "100%", aspectRatio: "4 / 3", ...style }} />;
  // Signed and object URLs cannot go through the Next image optimiser, so a plain img with lazy loading is used.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt ?? photo.title} loading="lazy" decoding="async" style={{ display: "block", width: "100%", aspectRatio: "4 / 3", objectFit: "cover", background: "var(--stage)", ...style }} />;
}

export function Avatar({ member, small }: { member: Member; small?: boolean }) {
  return <span className={"fpa-avatar" + (small ? " fpa-avatar--sm" : "")} data-tone={member.tone} title={member.name}>{member.initials}</span>;
}
