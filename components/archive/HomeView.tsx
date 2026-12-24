"use client";
import { FamilyAlbumAuto } from "./FamilyAlbum";
import Link from "next/link";
import { useMemo, useState } from "react";
import Icon from "@/components/Icon";
import { initialsOf } from "@/lib/data/profile";
import { generationLabel, generations, rows as treeRows } from "@/lib/data/tree";
import { Avatar, PhotoImage, useArchive, useLive } from "./ArchiveProvider";
import { Flower, YearBars, decadeOf, placeYear, plural } from "./parts";

const SPINES = [["hibiscus", "maroon", "on-hibiscus", "weave"], ["forest", "leaf", "on-forest", "lily"], ["ember", "flame", "on-ember", "fan"], ["mint", "forest", "on-mint", "louvre"], ["sun", "ember", "on-sun", "weave"]];
// The mosaic's five places: the newest photo is the large one.
const SPOTS = [{ c: 6, r: 4, cm: 6, rm: 3 }, { c: 3, r: 2, cm: 3, rm: 2 }, { c: 3, r: 2, cm: 3, rm: 2 }, { c: 2, r: 2, cm: 2, rm: 2 }, { c: 4, r: 2, cm: 4, rm: 2 }];

/** The family site's front page, drawn from what is in the archive right now. */
export default function HomeView() {
  const { me, members, can } = useArchive();
  const photos = useLive((s) => s.listPhotos(), ["photos"]) ?? [];
  const albums = useLive((s) => s.listAlbums(), ["albums"]) ?? [];
  const people = useLive((s) => s.listPeople(), ["people"]) ?? [];
  const [decade, setDecade] = useState<number>();

  const recent = photos.slice(0, 5), strip = photos.slice(0, 8);
  const month = Date.now() - 30 * 86_400_000;
  const waiting = photos.filter((p) => p.needsReview).length;
  const stories = photos.filter((p) => p.story).length + people.filter((p) => p.story).length;
  const places = useMemo(() => [...new Map(photos.filter((p) => p.place && p.takenYear).sort((a, b) => a.takenYear! - b.takenYear!).map((p) => [p.place, `${p.place} ${p.takenYear}`])).values()], [photos]);
  const inDecade = decade === undefined ? [] : photos.filter((p) => p.takenYear && decadeOf(p.takenYear) === decade);
  const years = photos.map((p) => p.takenYear).filter(Boolean) as number[];
  const gen = useMemo(() => generations(people), [people]), grid = useMemo(() => treeRows(people), [people]);
  const mine = people.find((p) => p.memberId === me.id);
  const byMember = new Map(members.map((m) => [m.id, m]));
  const lead = albums[0], leadPhotos = lead ? lead.photoIds.map((i) => photos.find((p) => p.id === i)).filter(Boolean) : [];
  const cover = lead ? photos.find((p) => p.id === lead.coverId) ?? leadPhotos[0] : undefined;
  const uploader = (id: string) => byMember.get(id);

  return (
    <main id="main" style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <FamilyAlbumAuto />
      <section className="fpa-pat fpa-pat--louvre fpa-pat--on-color" style={{ position: "relative", overflow: "hidden", backgroundColor: "var(--sun)", color: "var(--on-sun)", marginTop: "var(--space-4)", paddingTop: "var(--space-7)" }}>
        <Flower size={320} style={{ right: -160, top: -170, transform: "rotate(30deg)" }} />
        <div style={{ position: "relative", display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "var(--space-5) var(--space-7)", padding: "0 var(--gutter)" }}>
          <div style={{ flex: "999 1 520px", minWidth: 0 }}>
            <div className="fpa-overline" style={{ color: "var(--on-sun)" }}>Persaud and Mohammad Family</div>
            <h1 className="fpa-shout" style={{ margin: "var(--space-3) 0 0", fontSize: "clamp(44px, 8.4cqi, 116px)", lineHeight: 0.96, letterSpacing: "-0.04em", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.06em 0.2em" }}>
              <span>Every</span>
              {photos[0] ? <span style={{ display: "inline-flex", width: "1.7em", height: "0.72em", border: "6px solid var(--stage)", background: "var(--stage)", boxSizing: "border-box" }}><PhotoImage photo={photos[0]} alt="" style={{ aspectRatio: "auto", height: "100%" }} /></span> : null}
              <span>photo</span><span>has a</span>
              <span aria-hidden="true" className="fpa-pat fpa-pat--weave" style={{ display: "inline-block", width: "1.1em", height: "0.72em", backgroundColor: "var(--hibiscus)", ["--pat" as string]: "var(--maroon)", border: "6px solid var(--stage)", boxSizing: "border-box" }} />
              <span>story</span>
            </h1>
          </div>
          <div style={{ flex: "1 1 300px", minWidth: 0, display: "flex", flexDirection: "column", gap: "var(--space-4)", paddingBottom: "var(--space-2)" }}>
            <p style={{ margin: 0, fontSize: 17, lineHeight: "28px", fontWeight: 400 }}>Welcome back, {me.name.split(/\s+/)[0]}. Add a print, name a face, or tell the story behind it.</p>
            <div className="fpa-row">
              {can("photos.upload") ? <Link className="fpa-btn fpa-btn--ink fpa-btn--lg" href="/portal/library#upload"><Icon name="upload" />Upload photos</Link> : <Link className="fpa-btn fpa-btn--ink fpa-btn--lg" href="/albums"><Icon name="album" />Browse the albums</Link>}
              <Link className="fpa-btn fpa-btn--lg" href="/slideshows"><Icon name="slideshow" />Play a slideshow</Link>
            </div>
          </div>
        </div>
        {strip.length ? (
          <div className="fpa-filmstrip" aria-label="Newest photos">
            {strip.map((p) => <Link key={p.id} href={"/photos/" + p.id} aria-label={"Open " + p.title}><PhotoImage photo={p} style={{ aspectRatio: "auto", height: "100%" }} /></Link>)}
          </div>
        ) : <div style={{ height: "var(--space-7)" }} />}
        {places.length ? <div className="fpa-ticker" aria-hidden="true"><div>{[...places, ...places, ...places].map((t, i) => <span key={i}>{t}<Icon name="lily" /></span>)}</div></div> : null}
      </section>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "var(--space-3)", padding: "var(--space-6) var(--gutter) 0" }}>
        {[
          { href: "/portal/library", tone: "sun", icon: "photo", label: "Photos", value: photos.length, note: `${photos.filter((p) => p.createdAt > month).length} added this month` },
          { href: "/albums", tone: "forest", icon: "album", label: "Albums", value: albums.length, note: years.length ? `${Math.min(...years)} to ${Math.max(...years)}` : "Start the first one" },
          { href: "/tree", tone: "hibiscus", icon: "people", label: "Relatives", value: people.length, note: plural(grid.length, "generation") },
          { href: "/tree", tone: "ember", icon: "story", label: "Stories", value: stories, note: "Told on photos and in the tree" },
          { href: "/portal/review", tone: undefined, icon: "scan", label: "To review", value: waiting, note: waiting ? "Waiting for names and dates" : "All caught up" },
        ].map((s, i) => (
          <div key={s.label} style={{ paddingTop: i % 2 ? "var(--space-5)" : 0 }}>
            <Link className="fpa-stat" href={s.href} data-tone={s.tone}><div className="fpa-stat__label"><Icon name={s.icon} />{s.label}</div><div><div className="fpa-stat__value">{s.value.toLocaleString()}</div><div className="fpa-stat__note">{s.note}</div></div></Link>
          </div>
        ))}
      </section>

      <section style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-4)", padding: "var(--space-7) var(--gutter)" }}>
        <div style={{ flex: "0 0 auto", display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-4)" }}>
          <h2 className="fpa-shout fpa-vert fpa-hide-sm" style={{ margin: 0, fontSize: 32, lineHeight: "36px" }}>Recently added</h2>
          <h2 className="fpa-shout fpa-only-sm" style={{ margin: 0, fontSize: 28, lineHeight: "32px" }}>Recently added</h2>
          <Link className="fpa-btn fpa-btn--icon fpa-btn--ink fpa-hide-sm" href="/portal/library" aria-label="See all photos"><Icon name="arrow-right" /></Link>
        </div>
        {recent.length ? (
          <div className="fpa-mosaic" style={{ flex: "1 1 480px", minWidth: 0, ["--rowh" as string]: "112px", ["--rowh-m" as string]: "108px", ["--rowh-s" as string]: "150px", ["--cols-s" as string]: "2" }}>
            {recent.map((p, i) => { const by = uploader(p.uploadedBy), s = SPOTS[i]; return (
              <Link key={p.id} href={"/photos/" + p.id} className="fpa-tile" style={{ ["--c" as string]: s.c, ["--r" as string]: s.r, ["--cm" as string]: s.cm, ["--rm" as string]: s.rm, ["--cs" as string]: i === 0 ? 2 : 1, ["--rs" as string]: i === 0 ? 2 : 1 }}>
                <PhotoImage photo={p} style={{ aspectRatio: "auto", height: "100%" }} />
                <span className="fpa-tile__n">{String(i + 1).padStart(2, "0")}</span>
                <span className="fpa-tile__cap"><span style={{ minWidth: 0 }}><b>{p.title}</b><small>{placeYear(p)}</small></span>{by ? <Avatar member={by} small /> : null}</span>
              </Link>
            ); })}
          </div>
        ) : <div style={{ flex: "1 1 480px" }} className="fpa-empty"><span className="fpa-empty__mark"><Icon name="photo" className="fpa-icon--xl" /></span><div className="fpa-empty__title">No photos yet</div><p>The first uploads will show up here for the whole family.</p>{can("photos.upload") ? <Link className="fpa-btn fpa-btn--ink" href="/portal/library#upload"><Icon name="upload" />Upload photos</Link> : null}</div>}
      </section>

      <section className="fpa-pat fpa-pat--weave fpa-pat--on-dark" style={{ backgroundColor: "var(--stage)", color: "var(--on-stage)", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--space-6)", padding: "var(--space-7) var(--gutter)" }}>
        <div style={{ flex: "1 1 280px", minWidth: 0 }}>
          <div className="fpa-overline" style={{ color: "var(--on-stage)" }}>Travel through the years</div>
          <h2 className="fpa-shout" style={{ margin: "var(--space-2) 0 var(--space-3)", fontSize: "clamp(44px, 7cqi, 96px)", lineHeight: 0.92, letterSpacing: "-0.04em", color: "var(--sun)" }}>{decade === undefined ? (years.length ? <>{Math.min(...years)} to {Math.max(...years)}</> : "The years") : <>The {decade}s</>}</h2>
          <p style={{ margin: 0, maxWidth: 360 }}>{decade === undefined ? `${plural(years.length, "photo")} with a year. Choose a bar to open a decade.` : `${plural(inDecade.length, "photo")} from ${decade} to ${decade + 9}.`}</p>
        </div>
        <div style={{ flex: "999 1 420px", minWidth: 0, background: "var(--surface-raised)", color: "var(--ink)", padding: "var(--space-5)", boxShadow: "12px 12px 0 var(--sun)", transform: "rotate(-1deg)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          <div className="fpa-row">
            {decade !== undefined ? <button className="fpa-chip" aria-pressed="true" onClick={() => setDecade(undefined)}>{decade} to {decade + 9}<Icon name="close" className="fpa-icon--sm" /></button> : <span className="fpa-chip" aria-hidden="true" style={{ cursor: "default" }}>All years</span>}
            <span className="fpa-spacer" />
            <Link className="fpa-btn fpa-btn--sm fpa-btn--ink" href={decade === undefined ? "/portal/library" : `/portal/library?from=${decade}&to=${decade + 9}`}>{decade === undefined ? "Open the library" : "Open these years"}<Icon name="arrow-right" className="fpa-icon--sm" /></Link>
          </div>
          <YearBars photos={photos} decade={decade} onPick={setDecade} />
          {inDecade.length ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))", gap: 6 }}>{inDecade.slice(0, 8).map((p) => <Link key={p.id} href={"/photos/" + p.id} aria-label={"Open " + p.title} style={{ display: "block" }}><PhotoImage photo={p} style={{ aspectRatio: "1" }} /></Link>)}</div> : null}
        </div>
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)", padding: "var(--space-7) var(--gutter)" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "var(--space-4)" }}>
          <h2 className="fpa-shout" style={{ margin: 0, flex: "1 1 280px", fontSize: "clamp(40px, 6cqi, 80px)", lineHeight: 0.95, letterSpacing: "-0.04em" }}>{plural(albums.length, "album")}</h2>
          <p style={{ margin: 0, flex: "0 1 300px" }}>Weddings, festivals, school days and the years before the family left.</p>
          <Link className="fpa-btn fpa-btn--primary" href="/albums">See them all<Icon name="arrow-right" className="fpa-icon--sm" /></Link>
        </div>
        {lead ? (
          <div className="fpa-accordion" style={{ display: "flex", gap: 8, height: 440, background: "var(--stage)", border: "8px solid var(--stage)" }}>
            <Link href={"/albums/" + lead.id} className="fpa-accordion__cover" style={{ flex: "5 1 0", minWidth: 0, position: "relative", display: "flex", color: "var(--sun)", textDecoration: "none" }}>
              <div style={{ flex: 1, display: "flex", filter: "grayscale(1)" }}>{cover ? <PhotoImage photo={cover} alt="" style={{ aspectRatio: "auto", height: "100%" }} /> : <div className="fpa-pat fpa-pat--fan fpa-pat--on-dark" style={{ flex: 1 }} />}</div>
              <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "var(--scrim)" }} />
              <div style={{ position: "absolute", left: "var(--space-5)", right: "var(--space-5)", bottom: "var(--space-5)" }}>
                <div className="fpa-overline" style={{ color: "var(--on-stage)" }}>{plural(leadPhotos.length, "photo")}</div>
                <div className="fpa-shout" style={{ fontSize: "clamp(26px, 3.4cqi, 44px)", lineHeight: 1, letterSpacing: "-0.03em" }}>{lead.title}</div>
              </div>
            </Link>
            {albums.slice(1, 6).map((a, i) => { const [bg, pat, fg, kind] = SPINES[i % SPINES.length]; return (
              <Link key={a.id} href={"/albums/" + a.id} className={"fpa-spine fpa-pat fpa-pat--" + kind} style={{ flex: "1 1 0", minWidth: 0, position: "relative", backgroundColor: `var(--${bg})`, ["--pat" as string]: `var(--${pat})`, color: `var(--${fg})`, textDecoration: "none", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", padding: "var(--space-4) 0" }}>
                <span className="fpa-badge" style={{ background: "var(--stage)", color: "var(--sun)" }}>{a.photoIds.length}</span>
                <span className="fpa-shout fpa-vert" style={{ fontSize: 16, lineHeight: "20px", maxHeight: 340, overflow: "hidden", textOverflow: "ellipsis" }}>{a.title}</span>
              </Link>
            ); })}
          </div>
        ) : <div className="fpa-empty"><span className="fpa-empty__mark"><Icon name="album" className="fpa-icon--xl" /></span><div className="fpa-empty__title">No albums yet</div><p>An album gathers photos around a person, a place or a day.</p><Link className="fpa-btn fpa-btn--ink" href="/albums"><Icon name="plus" />Start an album</Link></div>}
      </section>

      <section className="fpa-pat fpa-pat--lily fpa-pat--on-color" style={{ position: "relative", overflow: "hidden", backgroundColor: "var(--mint)", color: "var(--on-mint)", display: "flex", flexWrap: "wrap", gap: "var(--space-6) var(--space-8)", padding: "var(--space-7) var(--gutter)" }}>
        <Flower size={260} style={{ right: -90, bottom: -120, transform: "rotate(200deg)" }} />
        <div style={{ flex: "1 1 260px", minWidth: 0, position: "relative" }}>
          <div className="fpa-overline" style={{ color: "var(--on-mint)" }}>The family</div>
          <div className="fpa-shout" style={{ fontSize: "clamp(96px, 16cqi, 208px)", lineHeight: 0.82, letterSpacing: "-0.06em" }}>{people.length}</div>
          <p style={{ margin: "var(--space-3) 0 var(--space-4)", maxWidth: 320, fontWeight: 400 }}>relatives across {plural(grid.length, "generation")}, and room for the ones nobody has named yet.</p>
          <Link className="fpa-btn fpa-btn--ink" href="/tree"><Icon name="tree" />Open the family tree</Link>
        </div>
        <div style={{ flex: "999 1 420px", minWidth: 0, position: "relative", display: "flex", flexDirection: "column" }}>
          {grid.map((row, i) => (
            <Link key={i} href="/tree" className="fpa-genrow">
              <span className="fpa-overline" style={{ color: "var(--on-mint)", flex: "0 0 120px" }}>{generationLabel(mine ? i - (gen.get(mine.id) ?? 0) : undefined, i)}</span>
              <span className="fpa-avatars" style={{ paddingLeft: 10 }}>{row.slice(0, 6).map((p) => { const m = p.memberId ? byMember.get(p.memberId) : undefined; return m ? <Avatar key={p.id} member={m} size="lg" /> : <span key={p.id} className="fpa-avatar fpa-avatar--lg" data-tone={p.tone || undefined} title={p.name}>{initialsOf(p.name)}</span>; })}</span>
              <span style={{ minWidth: 0, fontWeight: 400 }}>{row.slice(0, 4).map((p) => p.name).join(", ")}{row.length > 4 ? ` and ${row.length - 4} more` : ""}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="fpa-pat fpa-pat--rays fpa-pat--on-dark" style={{ backgroundColor: "var(--stage)", color: "var(--on-stage)", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--space-5) var(--space-7)", padding: "var(--space-7) var(--gutter)" }}>
        <h2 className="fpa-shout" style={{ margin: 0, flex: "999 1 420px", fontSize: "clamp(40px, 6.4cqi, 88px)", lineHeight: 0.95, letterSpacing: "-0.04em", color: "var(--sun)" }}>Keep every story</h2>
        <div style={{ flex: "1 1 260px", display: "flex", flexDirection: "column", gap: "var(--space-3)", alignItems: "flex-start" }}>
          <p style={{ margin: 0 }}>{waiting ? `${plural(waiting, "photo")} ${waiting === 1 ? "is" : "are"} waiting for names and dates. Ask an elder while the stories are still close.` : "Every photo has its names and dates. Add the next box of prints."}</p>
          <Link className="fpa-btn fpa-btn--accent" href={waiting ? "/portal/review" : "/portal/library#upload"}><Icon name={waiting ? "face" : "upload"} />{waiting ? "Help name them" : "Add photos"}</Link>
        </div>
      </section>
    </main>
  );
}
