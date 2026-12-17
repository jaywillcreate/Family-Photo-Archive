"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Icon from "@/components/Icon";
import type { Photo } from "@/lib/data/types";
import { PhotoImage, useArchive, useLive } from "./ArchiveProvider";
import { Empty, placeYear, plural } from "./parts";

type Order = "oldest" | "newest" | "shuffle";

/** Plays an album, your favourites or the whole library, one photo at a time, with its caption. */
export default function SlideshowView() {
  const { me } = useArchive();
  const router = useRouter();
  const source = useSearchParams().get("album") ?? "all";
  const albums = useLive((s) => s.listAlbums(), ["albums"]);
  const photos = useLive((s) => s.listPhotos(), ["photos"]);
  const [order, setOrder] = useState<Order>("oldest");
  const [seconds, setSeconds] = useState(5);
  const [captions, setCaptions] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [seed, setSeed] = useState(1);
  const stage = useRef<HTMLDivElement>(null);

  const album = albums?.find((a) => a.id === source);
  const slides = useMemo(() => {
    const all = photos ?? [];
    const set: Photo[] = source === "favourites" ? all.filter((p) => p.favouriteBy.includes(me.id)) : album ? (album.photoIds.map((id) => all.find((p) => p.id === id)).filter(Boolean) as Photo[]) : source === "all" ? [...all] : [];
    if (order === "shuffle") { let x = seed; const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648); return set.map((p) => [rnd(), p] as const).sort((a, b) => a[0] - b[0]).map(([, p]) => p); }
    return set.sort((a, b) => (order === "oldest" ? (a.takenYear ?? 9999) - (b.takenYear ?? 9999) || a.createdAt - b.createdAt : (b.takenYear ?? 0) - (a.takenYear ?? 0) || b.createdAt - a.createdAt));
  }, [photos, album, source, order, seed, me.id]);
  const count = slides.length, i = count ? Math.min(at, count - 1) : 0, current = slides[i];
  const go = useCallback((n: number) => setAt((c) => (count ? (Math.min(c, count - 1) + n + count) % count : 0)), [count]);

  useEffect(() => { setAt(0); }, [source, order, seed]);
  useEffect(() => { if (!playing || count < 2) return; const t = setTimeout(() => go(1), seconds * 1000); return () => clearTimeout(t); }, [playing, i, seconds, count, go]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; if (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA") return;
      if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); else if (e.key === " ") { e.preventDefault(); setPlaying((p) => !p); }
    };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, [go]);
  const full = () => { const el = stage.current; if (!el) return; if (document.fullscreenElement) void document.exitFullscreen(); else void el.requestFullscreen?.().catch(() => {}); };
  const title = source === "favourites" ? "Your favourites" : album ? album.title : "Every photo";

  return (
    <main id="main" style={{ display: "flex", flexDirection: "column", overflow: "hidden", flex: 1 }}>
      <section className="fpa-pat fpa-pat--rays fpa-pat--on-color" style={{ backgroundColor: "var(--ember)", color: "var(--on-ember)", marginTop: "var(--space-4)", display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "var(--space-5) var(--space-6)", padding: "var(--space-6) var(--gutter)" }}>
        <div style={{ flex: "999 1 420px", minWidth: 0 }}>
          <div className="fpa-overline" style={{ color: "var(--on-ember)" }}>Slideshow, {plural(count, "photo")}</div>
          <h1 className="fpa-shout" style={{ margin: "var(--space-2) 0 0", fontSize: "clamp(40px, 6.6cqi, 92px)", lineHeight: 0.92, letterSpacing: "-0.04em", overflowWrap: "anywhere" }}>{title}</h1>
        </div>
        <div className="fpa-row" style={{ flex: "1 1 360px" }}>
          <div className="fpa-field" style={{ flex: "2 1 180px" }}><label htmlFor="ss-src">Play</label>
            <select id="ss-src" className="fpa-select" value={album || source === "favourites" ? source : "all"} onChange={(e) => router.replace(e.target.value === "all" ? "/slideshows" : "/slideshows?album=" + encodeURIComponent(e.target.value))}>
              <option value="all">Every photo</option><option value="favourites">Your favourites</option>
              {(albums ?? []).map((a) => <option key={a.id} value={a.id}>{a.title} ({a.photoIds.length})</option>)}
            </select></div>
          <div className="fpa-field" style={{ flex: "1 1 130px" }}><label htmlFor="ss-order">Order</label>
            <select id="ss-order" className="fpa-select" value={order} onChange={(e) => { setOrder(e.target.value as Order); if (e.target.value === "shuffle") setSeed((s) => s + 1); }}><option value="oldest">Oldest first</option><option value="newest">Newest first</option><option value="shuffle">Shuffled</option></select></div>
          <div className="fpa-field" style={{ flex: "1 1 110px" }}><label htmlFor="ss-sec">Each photo</label>
            <select id="ss-sec" className="fpa-select" value={seconds} onChange={(e) => setSeconds(Number(e.target.value))}>{[3, 5, 8, 12].map((n) => <option key={n} value={n}>{n} seconds</option>)}</select></div>
        </div>
      </section>

      <section className="fpa-pat fpa-pat--weave fpa-pat--on-dark" style={{ backgroundColor: "var(--stage)", color: "var(--on-stage)", padding: "var(--space-6) var(--gutter)", display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-4)", flex: 1 }}>
        {photos === undefined || albums === undefined ? <div className="fpa-skel" style={{ width: "100%", maxWidth: 960, aspectRatio: "16 / 9" }} />
        : !current ? <div style={{ color: "var(--ink)", width: "100%", maxWidth: 640 }}><Empty icon="slideshow" title={source === "favourites" ? "No favourites yet" : "Nothing to play"}><p>{source === "favourites" ? "Star photos you love and they play here." : "This album has no photos yet."}</p><Link className="fpa-btn fpa-btn--ink" href="/portal/library"><Icon name="photo" />Open the library</Link></Empty></div> : (
          <>
            <div ref={stage} className="fpa-show__stage fpa-player" aria-roledescription="slideshow" aria-label={title}>
              <div key={current.id} className="fpa-player__photo"><PhotoImage photo={current} size="full" style={{ aspectRatio: "auto", height: "100%", objectFit: "contain", background: "transparent" }} /></div>
              {captions ? <div className="fpa-player__cap" aria-live={playing ? "off" : "polite"}><b>{current.title}</b><span>{placeYear(current)}{current.people.length ? " · " + current.people.join(", ") : ""}</span>{current.story ? <p>{current.story}</p> : null}</div> : null}
              <div className="fpa-show__bar" style={{ background: "linear-gradient(transparent, rgba(0,0,0,.72))" }}>
                <button aria-label="Previous photo" onClick={() => go(-1)}><Icon name="arrow-left" /></button>
                <button aria-label={playing ? "Pause" : "Play"} onClick={() => setPlaying(!playing)}><Icon name={playing ? "pause" : "play"} /></button>
                <button aria-label="Next photo" onClick={() => go(1)}><Icon name="arrow-right" /></button>
                <div className="fpa-show__track" role="progressbar" aria-valuemin={1} aria-valuemax={count} aria-valuenow={i + 1} aria-label="Position in the slideshow"><i style={{ width: ((i + 1) / count) * 100 + "%" }} /></div>
                <span>{i + 1} of {count}</span>
                <button aria-label={captions ? "Hide captions" : "Show captions"} aria-pressed={captions} onClick={() => setCaptions(!captions)}><Icon name="caption" /></button>
                <button aria-label="Full screen" onClick={full}><Icon name="fullscreen" /></button>
              </div>
            </div>
            <div className="fpa-strip" role="group" aria-label="Photos in this slideshow" style={{ width: "100%", maxWidth: 960, background: "rgba(255,252,232,.08)" }}>
              {slides.map((p, n) => <button key={p.id} className="fpa-slide" aria-current={n === i ? "true" : undefined} aria-label={`Show photo ${n + 1}, ${p.title}`} onClick={() => { setAt(n); setPlaying(false); }}><span className="fpa-slide__n">{n + 1}</span><PhotoImage photo={p} alt="" style={{ aspectRatio: "3 / 2" }} /></button>)}
            </div>
            <div className="fpa-row" style={{ fontSize: 13 }}>
              <span>Arrow keys move, space plays and pauses.</span>
              <Link href={"/photos/" + current.id} style={{ color: "var(--sun)", fontWeight: 600 }}>Open this photo</Link>
              {album ? <Link href={"/albums/" + album.id} style={{ color: "var(--sun)", fontWeight: 600 }}>Open the album</Link> : null}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
