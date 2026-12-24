"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Icon from "@/components/Icon";
import { AlbumDialog, useAlbumRules } from "./AlbumParts";
import { PhotoImage, useArchive, useLive } from "./ArchiveProvider";
import { FamilyAlbumAuto } from "./FamilyAlbum";
import { Empty, plural } from "./parts";

const TONES = [["sun", "on-sun"], ["mint", "on-mint"], ["hibiscus", "on-hibiscus"], ["ember", "on-ember"], ["forest", "on-forest"]];

export default function AlbumsView() {
  const { members } = useArchive();
  const router = useRouter();
  const rules = useAlbumRules();
  const albums = useLive((s) => s.listAlbums(), ["albums"]);
  const photos = useLive((s) => s.listPhotos(), ["photos"]) ?? [];
  const [adding, setAdding] = useState(false);
  const list = albums ?? [];
  return (
    <main id="main" style={{ display: "flex", flexDirection: "column", overflow: "hidden", flex: 1 }}>
      <section className="fpa-pat fpa-pat--fan fpa-pat--on-dark" style={{ backgroundColor: "var(--stage)", color: "var(--on-stage)", marginTop: "var(--space-4)", display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "var(--space-5) var(--space-6)", padding: "var(--space-7) var(--gutter) var(--space-6)" }}>
        <div style={{ flex: "999 1 420px", minWidth: 0 }}>
          <div className="fpa-overline" style={{ color: "var(--on-stage)" }}>{albums === undefined ? "Opening the albums" : `${plural(list.length, "album")}, ${plural(new Set(list.flatMap((a) => a.photoIds)).size, "photo")}`}</div>
          <h1 className="fpa-shout" style={{ margin: "var(--space-2) 0 0", fontSize: "clamp(48px, 8cqi, 112px)", lineHeight: 0.92, letterSpacing: "-0.04em", color: "var(--sun)" }}>Albums</h1>
        </div>
        <div className="fpa-row">
          {rules.mayCreate ? <button className="fpa-btn fpa-btn--accent" onClick={() => setAdding(true)}><Icon name="plus" />New album</button> : null}
          <Link className="fpa-btn" href="/slideshows"><Icon name="play" />Play a slideshow</Link>
        </div>
      </section>
      <section style={{ padding: "var(--space-6) var(--gutter) var(--space-7)" }}>
        {albums === undefined ? <div className="fpa-skel" style={{ height: 320 }} /> : list.length === 0 ? (
          <Empty icon="album" title="No albums yet"><p>An album gathers photos around a person, a place or a day, with the story that goes with them.</p>{rules.mayCreate ? <button className="fpa-btn fpa-btn--ink" onClick={() => setAdding(true)}><Icon name="plus" />Start the first album</button> : null}</Empty>
        ) : (
          <div className="fpa-albumgrid">
            {list.map((a, i) => {
              const inside = a.photoIds.map((id) => photos.find((p) => p.id === id)).filter(Boolean) as typeof photos;
              const cover = inside.find((p) => p.id === a.coverId) ?? inside[0], by = members.find((m) => m.id === a.createdBy), [bg, fg] = TONES[i % TONES.length];
              const years = inside.map((p) => p.takenYear).filter(Boolean) as number[];
              return (
                <Link key={a.id} href={a.source === "drive" ? "/albums/family-album" : "/albums/" + a.id} className="fpa-albumcard" style={{ ["--card" as string]: `var(--${bg})`, ["--on-card" as string]: `var(--${fg})` }}>
                  <div className="fpa-albumcard__cover">
                    {cover ? <PhotoImage photo={cover} alt="" style={{ aspectRatio: "auto", height: "100%" }} /> : <div className="fpa-pat fpa-pat--fan fpa-pat--on-dark" style={{ height: "100%", background: "var(--stage)" }} />}
                    <span className="fpa-badge" style={{ position: "absolute", right: 8, top: 8, background: "var(--stage)", color: "var(--sun)" }}>{a.photoIds.length}</span>
                    {inside.length > 1 ? <div className="fpa-albumcard__more">{inside.filter((p) => p !== cover).slice(0, 3).map((p) => <PhotoImage key={p.id} photo={p} alt="" style={{ aspectRatio: "1" }} />)}</div> : null}
                  </div>
                  <div className="fpa-albumcard__foot">
                    <div className="fpa-shout" style={{ fontSize: 20, lineHeight: "24px", overflowWrap: "anywhere" }}>{a.title}</div>
                    <div style={{ fontSize: 13, lineHeight: "18px", fontWeight: 400 }}>{[years.length ? (Math.min(...years) === Math.max(...years) ? String(years[0]) : `${Math.min(...years)} to ${Math.max(...years)}`) : null, plural(a.photoIds.length, "photo"), a.source === "drive" ? "from Google Drive" : by ? "by " + by.name.split(/\s+/)[0] : null].filter(Boolean).join(" · ")}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
      <FamilyAlbumAuto />
      {adding ? <AlbumDialog albums={list} onClose={() => setAdding(false)} onSaved={(a) => router.push("/albums/" + a.id)} /> : null}
    </main>
  );
}
