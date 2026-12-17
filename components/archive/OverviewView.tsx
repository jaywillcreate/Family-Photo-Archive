"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { sizeLabel, space, type Space } from "@/lib/upload/space";
import { Avatar, FORMER_MEMBER, PhotoImage, useArchive, useLive } from "./ArchiveProvider";
import { Flower, YearBars, decadeOf, plural } from "./parts";

const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "Just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : m < 2880 ? "Yesterday" : new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" }); };

/** The portal's front page: what needs doing, what just happened, and where everything is. */
export default function OverviewView() {
  const { store, me, members, can } = useArchive();
  const photos = useLive((s) => s.listPhotos(), ["photos"]) ?? [];
  const albums = useLive((s) => s.listAlbums(), ["albums"]) ?? [];
  const people = useLive((s) => s.listPeople(), ["people"]) ?? [];
  const log = useLive((s) => (can("members.manage") ? s.listActivity(6) : Promise.resolve([])), ["activity"], [me.role]) ?? [];
  const [room, setRoom] = useState<Space>();
  const [decade, setDecade] = useState<number>();
  // The greeting depends on the visitor's clock, so it is filled in after the page loads.
  const [now, setNow] = useState<Date>();
  useEffect(() => { setNow(new Date()); if (store.kind === "local") space().then(setRoom); }, [store, photos.length]);

  const first = me.name.split(/\s+/)[0], hour = now?.getHours() ?? 12;
  const waiting = photos.filter((p) => p.needsReview), mine = photos.filter((p) => p.uploadedBy === me.id);
  const bytes = photos.reduce((n, p) => n + p.bytes, 0), month = Date.now() - 30 * 86_400_000;
  const years = photos.map((p) => p.takenYear).filter(Boolean) as number[];
  const busiest = [...years.reduce((m, y) => m.set(y, (m.get(y) ?? 0) + 1), new Map<number, number>())].sort((a, b) => b[1] - a[1])[0];
  const steps = [
    { done: !!me.avatar, label: "Add your profile picture", href: "/profile", icon: "person" },
    { done: mine.length > 0, label: "Upload your first photo", href: "/portal/library#upload", icon: "upload", skip: !can("photos.upload") },
    { done: photos.some((p) => p.people.length > 0 && !p.src), label: "Name someone in an uploaded photo", href: "/portal/review", icon: "face", skip: !can("photos.upload") },
    { done: albums.some((a) => a.createdBy === me.id), label: "Start an album", href: "/albums", icon: "album", skip: !can("photos.upload") },
    { done: people.some((p) => p.memberId === me.id), label: "Find yourself in the family tree", href: "/tree", icon: "tree" },
  ].filter((s) => !s.skip);
  const left = steps.filter((s) => !s.done).length;
  const tiles = [
    { href: "/portal/library", tone: "stage", icon: "photo", label: "Photos", value: photos.length.toLocaleString(), note: `${photos.filter((p) => p.createdAt > month).length} added this month` },
    { href: "/portal/review", tone: "mint", icon: "scan", label: "To review", value: String(waiting.length), note: waiting.length ? "Without names or dates" : "All caught up" },
    { href: "/portal/members", tone: "hibiscus", icon: "people", label: "Members", value: String(members.length), note: plural(members.filter((m) => m.role === "owner" || m.role === "admin").length, "manager") },
    { href: "/albums", tone: "ember", icon: "album", label: "Albums", value: String(albums.length), note: plural(people.length, "relative") + " in the tree" },
    { href: "/portal/settings", tone: "forest", icon: "storage", label: "Storage", value: sizeLabel(bytes), note: room ? `${sizeLabel(room.free)} free in this browser` : "Originals kept untouched" },
  ];

  return (
    <>
      <section className="fpa-pat fpa-pat--louvre fpa-pat--on-color" style={{ position: "relative", overflow: "hidden", backgroundColor: "var(--sun)", color: "var(--on-sun)", display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "var(--space-5) var(--space-6)", padding: "var(--space-6) var(--gutter)" }}>
        <Flower size={240} style={{ right: -110, top: -130, transform: "rotate(30deg)" }} />
        <div style={{ flex: "999 1 420px", minWidth: 0, position: "relative" }}>
          <div className="fpa-overline" style={{ color: "var(--on-sun)" }}>{now ? now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }) : "Portal"}</div>
          <h1 className="fpa-shout" style={{ margin: "var(--space-2) 0 var(--space-4)", fontSize: "clamp(40px, 6.6cqi, 92px)", lineHeight: 0.92, letterSpacing: "-0.04em", overflowWrap: "anywhere" }}>Good {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, {first}</h1>
          <div className="fpa-row">
            {can("photos.upload") ? <Link className="fpa-btn fpa-btn--ink" href="/portal/library#upload"><Icon name="upload" />Upload photos</Link> : null}
            <Link className="fpa-btn" href="/albums"><Icon name="album" />Albums</Link>
            <Link className="fpa-btn" href="/tree"><Icon name="tree" />Family tree</Link>
          </div>
        </div>
        <Link href="/portal/review" className="fpa-callout" style={{ position: "relative" }}>
          <span className="fpa-shout" style={{ fontSize: 56, lineHeight: 1, color: "var(--sun)", letterSpacing: "-0.04em" }}>{waiting.length}</span>
          <span><span className="fpa-overline" style={{ color: "var(--sun)", display: "block" }}>Review queue</span>{waiting.length ? `${waiting.length === 1 ? "photo is" : "photos are"} waiting for names and dates` : "Nothing is waiting. Well kept."}</span>
        </Link>
      </section>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "var(--space-3)", padding: "var(--space-5) var(--gutter) 0" }}>
        {tiles.map((t, i) => <div key={t.label} style={{ paddingTop: i % 2 ? "var(--space-4)" : 0 }}><Link className="fpa-stat" href={t.href} data-tone={t.tone}><div className="fpa-stat__label"><Icon name={t.icon} />{t.label}</div><div><div className="fpa-stat__value" style={t.value.length > 6 ? { fontSize: 26 } : undefined}>{t.value}</div><div className="fpa-stat__note">{t.note}</div></div></Link></div>)}
      </section>

      {left > 0 ? (
        <section style={{ padding: "var(--space-5) var(--gutter) 0" }}>
          <div className="fpa-card fpa-fret" style={{ padding: "var(--space-6) var(--space-5) var(--space-5)" }}>
            <div className="fpa-row"><h2 style={{ flex: 1 }}>Getting started</h2><span className="fpa-badge fpa-badge--sun">{steps.length - left} of {steps.length} done</span></div>
            <div className="fpa-progress" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={steps.length - left} aria-label="Getting started"><i style={{ width: ((steps.length - left) / steps.length) * 100 + "%" }} /></div>
            <ul className="fpa-steps">{steps.map((s) => <li key={s.label} data-done={s.done ? "true" : undefined}><span className="fpa-can" data-can={s.done ? "yes" : "no"}><Icon name={s.done ? "check" : s.icon} className="fpa-icon--sm" /></span>{s.done ? <span>{s.label}<span className="fpa-sr">, done</span></span> : <Link href={s.href}>{s.label}<Icon name="arrow-right" className="fpa-icon--sm" /></Link>}</li>)}</ul>
          </div>
        </section>
      ) : null}

      <section style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-4)", padding: "var(--space-5) var(--gutter) var(--space-6)", alignItems: "flex-start" }}>
        <div className="fpa-card fpa-fret" style={{ flex: "999 1 420px" }}>
          <div className="fpa-row"><h2 style={{ flex: 1 }}>Review queue</h2>{waiting.length ? <Link className="fpa-btn fpa-btn--sm" href="/portal/review">Open all {waiting.length}<Icon name="arrow-right" className="fpa-icon--sm" /></Link> : null}</div>
          {waiting.length === 0 ? <p>Every photo has its names and dates. New uploads wait here until someone fills them in.</p> : (
            <ol className="fpa-queue">
              {waiting.slice(0, 4).map((p) => { const by = members.find((m) => m.id === p.uploadedBy); const missing = [p.people.length ? "" : "no names", p.takenYear ? "" : "no year", p.place ? "" : "no place"].filter(Boolean).join(", "); return (
                <li key={p.id}>
                  <Link href={"/photos/" + p.id} aria-label={"Open " + p.title} style={{ display: "block" }}><PhotoImage photo={p} alt="" style={{ aspectRatio: "1" }} /></Link>
                  <div style={{ minWidth: 0 }}><b style={{ fontWeight: 600, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.title}</b><span className="fpa-muted" style={{ fontSize: 13 }}>Added by {by?.name.split(/\s+/)[0] ?? FORMER_MEMBER.toLowerCase()}{missing ? ", " + missing : ""}</span></div>
                  <Link className="fpa-btn fpa-btn--sm fpa-btn--ink" href={"/photos/" + p.id}><Icon name="face" className="fpa-icon--sm" />Add details</Link>
                </li>
              ); })}
            </ol>
          )}
        </div>
        <div className="fpa-pat fpa-pat--weave fpa-pat--on-dark" style={{ flex: "1 1 320px", minWidth: 0, backgroundColor: "var(--stage)", color: "var(--on-stage)", padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <div className="fpa-row"><h2 className="fpa-shout" style={{ margin: 0, flex: 1, fontSize: 19, lineHeight: "24px", color: "var(--sun)" }}>{can("members.manage") ? "Activity" : "Your uploads"}</h2>{can("members.manage") ? <Link className="fpa-btn fpa-btn--sm" href="/portal/activity">All activity</Link> : null}</div>
          {can("members.manage") ? (log.length === 0 ? <p style={{ margin: 0 }}>Nothing yet. Uploads, edits and comments show up here as they happen.</p> : (
            <ul className="fpa-feed" style={{ ["--line" as string]: "rgba(255,252,232,.18)" }}>
              {log.map((a) => { const m = members.find((x) => x.id === a.actorId); return <li key={a.id}>{m ? <Avatar member={m} /> : <span className="fpa-avatar" data-tone="neutral" aria-hidden="true"><Icon name="person" /></span>}<div style={{ overflowWrap: "anywhere" }}><b>{m?.id === me.id ? "You" : m?.name ?? FORMER_MEMBER}</b> {a.verb} {a.photoId ? <Link href={"/photos/" + a.photoId} style={{ color: "var(--sun)" }}><b>{a.detail}</b></Link> : <b>{a.detail}</b>}</div><time dateTime={new Date(a.createdAt).toISOString()} style={{ color: "var(--on-stage)", opacity: 0.75 }}>{ago(a.createdAt)}</time></li>; })}
            </ul>
          )) : mine.length === 0 ? <p style={{ margin: 0 }}>You have not added any photos yet.</p> : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))", gap: 6 }}>{mine.slice(0, 9).map((p) => <Link key={p.id} href={"/photos/" + p.id} aria-label={"Open " + p.title} style={{ display: "block" }}><PhotoImage photo={p} alt="" style={{ aspectRatio: "1" }} /></Link>)}</div>
          )}
        </div>
      </section>

      <section className="fpa-pat fpa-pat--lily fpa-pat--on-color" style={{ marginTop: "auto", backgroundColor: "var(--mint)", color: "var(--on-mint)", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--space-5) var(--space-6)", padding: "var(--space-6) var(--gutter) var(--space-7)" }}>
        <div style={{ flex: "1 1 280px", minWidth: 0 }}>
          <div className="fpa-overline" style={{ color: "var(--on-mint)" }}>The archive through time</div>
          <h2 className="fpa-shout" style={{ margin: "var(--space-2) 0", fontSize: "clamp(40px, 6cqi, 80px)", lineHeight: 0.92, letterSpacing: "-0.04em" }}>{years.length ? plural(Math.max(...years) - Math.min(...years) + 1, "year") : "No years yet"}</h2>
          <p style={{ margin: 0, maxWidth: 380, fontWeight: 400 }}>{years.length ? `${plural(years.length, "photo")} from ${Math.min(...years)} to ${Math.max(...years)}.${busiest && busiest[1] > 1 ? ` The busiest year is ${busiest[0]}, with ${busiest[1]}.` : ""} ${plural(photos.length - years.length, "photo")} still ${photos.length - years.length === 1 ? "has" : "have"} no year.` : "Add the year on a photo's page and the timeline fills in."}</p>
        </div>
        <div style={{ flex: "999 1 420px", minWidth: 0, background: "var(--surface-raised)", color: "var(--ink)", padding: "var(--space-5)", boxShadow: "10px 10px 0 var(--stage)", transform: "rotate(-1deg)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          <div className="fpa-row">
            {decade !== undefined ? <button className="fpa-chip" aria-pressed="true" onClick={() => setDecade(undefined)}>{decade} to {decade + 9}<Icon name="close" className="fpa-icon--sm" /></button> : <span className="fpa-chip" style={{ cursor: "default" }}>All years</span>}
            <span className="fpa-spacer" />
            {decade !== undefined ? <Link className="fpa-btn fpa-btn--sm fpa-btn--ink" href={`/portal/library?from=${decade}&to=${decade + 9}`}>Open {plural(photos.filter((p) => p.takenYear && decadeOf(p.takenYear) === decade).length, "photo")}<Icon name="arrow-right" className="fpa-icon--sm" /></Link> : null}
          </div>
          <YearBars photos={photos} decade={decade} onPick={setDecade} />
        </div>
      </section>
    </>
  );
}
