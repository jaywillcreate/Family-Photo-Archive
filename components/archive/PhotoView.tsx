"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/Icon";
import { useUi } from "@/components/ui/Feedback";
import { Avatar, FORMER_MEMBER, PhotoImage, useArchive, useLive, usePresence } from "./ArchiveProvider";

export default function PhotoView({ id }: { id: string }) {
  const { store, me, members, can } = useArchive();
  const ui = useUi();
  const router = useRouter();
  const photo = useLive((s) => s.getPhoto(id).then((p) => p ?? null), ["photos"], [id]);
  const comments = useLive((s) => s.listComments(id), ["comments"], [id]) ?? [];
  const here = usePresence("photo:" + id);
  const [draft, setDraft] = useState({ title: "", place: "", year: "", story: "" });
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState("");
  useEffect(() => { if (photo && !editing) setDraft({ title: photo.title, place: photo.place ?? "", year: photo.takenYear ? String(photo.takenYear) : "", story: photo.story ?? "" }); }, [photo, editing]);

  const albums = useLive((s) => s.listAlbums(), ["albums"]) ?? [];
  const everyPhoto = useLive((s) => s.listPhotos(), ["photos"]) ?? [];
  const tree = useLive((s) => s.listPeople(), ["people"]);
  // Everyone who can be named: the relatives in the tree, everyone with a profile, and anyone already named here.
  const names = useMemo(() => [...new Set([...(tree ?? []).map((p) => p.name), ...members.map((m) => m.name), ...(photo?.people ?? [])])], [tree, members, photo]);

  // Left and right arrows step through the library in the order it was added.
  const pos = everyPhoto.findIndex((p) => p.id === id), newer = pos > 0 ? everyPhoto[pos - 1] : undefined, older = pos >= 0 ? everyPhoto[pos + 1] : undefined;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; if (editing || t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || document.querySelector("dialog[open]")) return;
      if (e.key === "ArrowLeft" && newer) router.push("/photos/" + newer.id); else if (e.key === "ArrowRight" && older) router.push("/photos/" + older.id);
    };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, [newer, older, editing, router]);

  if (photo === undefined) return <main id="main" role="status" aria-label="Opening the photo" style={{ padding: "var(--space-6) var(--gutter)", flex: 1 }}><div className="fpa-skel" style={{ height: 420 }} /></main>;
  if (photo === null) return (
    <main id="main" style={{ padding: "var(--space-7) var(--gutter)", flex: 1 }}>
      <div className="fpa-empty" style={{ maxWidth: 560, margin: "0 auto" }}><span className="fpa-empty__mark"><Icon name="photo" className="fpa-icon--xl" /></span><div className="fpa-empty__title">Photo not found</div><p>It may have been deleted, or the link is wrong.</p><Link className="fpa-btn fpa-btn--ink" href="/portal/library"><Icon name="arrow-left" />Back to the library</Link></div>
    </main>
  );

  const editable = can("photos.edit", photo), mine = photo.favouriteBy.includes(me.id);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const year = Number(draft.year), title = draft.title.trim() || "Untitled";
    if (draft.year.trim() && !(Number.isInteger(year) && year > 1800 && year <= new Date().getFullYear())) return ui.toast("Enter the year as four digits, like 1962, or leave it empty", "error");
    const ok = await ui.run(async () => {
      await store.updatePhoto(id, { title, place: draft.place.trim() || undefined, takenYear: draft.year.trim() ? year : undefined, story: draft.story.trim() || undefined, needsReview: false });
      await store.log(me.id, "edited", title, id); return true;
    }, "The details were not saved");
    if (ok) { setEditing(false); ui.toast("Details saved"); }
  }
  async function comment(e: React.FormEvent) {
    e.preventDefault(); const text = body.trim(); if (!text) return;
    const ok = await ui.run(async () => { await store.addComment(id, me.id, text); await store.log(me.id, "commented on", photo!.title, id); return true; }, "Your comment was not posted");
    if (ok) setBody("");
  }
  async function removeComment(commentId: string) {
    if (!(await ui.confirm({ title: "Delete this comment?", confirm: "Delete comment", danger: true, body: <p style={{ margin: 0 }}>It is removed for everyone and cannot be brought back.</p> }))) return;
    await ui.run(() => store.deleteComment(commentId), "The comment was not deleted");
  }
  async function removePhoto() {
    if (!(await ui.confirm({ title: "Delete this photo?", confirm: "Delete photo", danger: true, body: <p style={{ margin: 0 }}>&ldquo;{photo!.title}&rdquo; and its comments are deleted for everyone. This cannot be undone.</p> }))) return;
    const ok = await ui.run(async () => { await store.deletePhoto(id); await store.log(me.id, "deleted", photo!.title); return true; }, "The photo was not deleted");
    if (ok) { ui.toast("Photo deleted"); router.push("/portal/library"); }
  }
  const inIt = photo.people.includes(me.name);
  const tagMe = () => ui.run(async () => { await store.tagSelf(id, me.name, !inIt); ui.toast(inIt ? "This photo was taken off your profile" : "This photo is now on your profile"); }, "Your name was not saved");
  const tag = (name: string) => ui.run(() => store.updatePhoto(id, { people: photo.people.includes(name) ? photo.people.filter((p) => p !== name) : [...photo.people, name] }), "The name was not saved");
  const favourite = () => ui.run(() => store.updatePhoto(id, { favouriteBy: mine ? photo.favouriteBy.filter((x) => x !== me.id) : [...photo.favouriteBy, me.id] }), "The favourite was not saved");
  const download = () => ui.run(async () => {
    const href = await store.photoUrl(photo, "full"); if (!href) throw new Error("The original file is missing");
    const a = document.createElement("a"); a.href = href; a.download = photo.title; a.click();
  }, "The download did not start");
  const uploader = members.find((m) => m.id === photo.uploadedBy);
  const inAlbums = albums.filter((a) => a.photoIds.includes(id));
  const mayOrganise = (a: { createdBy: string }) => me.role === "owner" || me.role === "admin" || me.role === "editor" || (me.role === "contributor" && a.createdBy === me.id);
  const addable = albums.filter((a) => !a.photoIds.includes(id) && mayOrganise(a));
  const intoAlbum = (albumId: string) => ui.run(async () => { await store.addToAlbum(albumId, [id]); ui.toast(`Added to "${albums.find((a) => a.id === albumId)?.title}"`); }, "The photo was not added");

  return (
    <main id="main" style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <section className="fpa-pat fpa-pat--weave fpa-pat--on-dark" style={{ backgroundColor: "var(--stage)", color: "var(--on-stage)", marginTop: "var(--space-4)", display: "flex", flexWrap: "wrap" }}>
        <div style={{ flex: "999 1 520px", minWidth: 0, padding: "var(--space-6) var(--gutter)", boxSizing: "border-box", display: "grid", placeItems: "center" }}>
          <div style={{ width: "100%", maxWidth: 820, transform: "rotate(-1deg)", boxShadow: "16px 16px 0 var(--sun)" }}><PhotoImage photo={photo} size="full" style={{ objectFit: "contain", aspectRatio: photo.width && photo.height ? `${photo.width} / ${photo.height}` : "4 / 3", maxHeight: "70vh" }} /></div>
        </div>
        <aside className="fpa-pat fpa-pat--louvre fpa-pat--on-color" style={{ flex: "1 1 320px", minWidth: 0, backgroundColor: "var(--sun)", color: "var(--on-sun)", padding: "var(--space-6)", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          <div className="fpa-row">
            <Link href="/portal/library" style={{ color: "var(--on-sun)", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 6 }}><Icon name="arrow-left" className="fpa-icon--sm" />Library</Link>
            <span className="fpa-spacer" />
            {newer ? <Link className="fpa-btn fpa-btn--icon fpa-btn--sm" href={"/photos/" + newer.id} aria-label={"Newer photo, " + newer.title} title="Newer (left arrow)"><Icon name="arrow-left" /></Link> : null}
            {pos >= 0 ? <span style={{ fontSize: 13, fontWeight: 400 }}>{pos + 1} of {everyPhoto.length}</span> : null}
            {older ? <Link className="fpa-btn fpa-btn--icon fpa-btn--sm" href={"/photos/" + older.id} aria-label={"Older photo, " + older.title} title="Older (right arrow)"><Icon name="arrow-right" /></Link> : null}
          </div>
          {editing ? (
            <form onSubmit={save} style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
              <div className="fpa-field"><label htmlFor="pt">Title</label><input id="pt" className="fpa-input" maxLength={120} autoFocus value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></div>
              <div style={{ display: "flex", gap: "var(--space-3)" }}>
                <div className="fpa-field" style={{ flex: 2 }}><label htmlFor="pp">Place</label><input id="pp" className="fpa-input" value={draft.place} onChange={(e) => setDraft({ ...draft, place: e.target.value })} /></div>
                <div className="fpa-field" style={{ flex: 1 }}><label htmlFor="py">Year</label><input id="py" className="fpa-input" inputMode="numeric" maxLength={4} placeholder="1962" value={draft.year} onChange={(e) => setDraft({ ...draft, year: e.target.value })} /></div>
              </div>
              <div className="fpa-field"><label htmlFor="ps2">The story</label><textarea id="ps2" className="fpa-input" rows={4} style={{ height: "auto", padding: "var(--space-3)", borderRadius: "var(--radius-md)" }} value={draft.story} onChange={(e) => setDraft({ ...draft, story: e.target.value })} /></div>
              <div className="fpa-row"><button className="fpa-btn fpa-btn--ink" type="submit">Save</button><button className="fpa-btn" type="button" onClick={() => setEditing(false)}>Cancel</button></div>
            </form>
          ) : (
            <>
              <h1 className="fpa-shout" style={{ margin: 0, fontSize: "clamp(26px, 3.4cqi, 44px)", lineHeight: 1, letterSpacing: "-0.03em", overflowWrap: "anywhere" }}>{photo.title}</h1>
              <div style={{ fontWeight: 400 }}>{[photo.place, photo.takenYear].filter(Boolean).join(", ") || "Place and date unknown"}</div>
              {photo.story ? <blockquote style={{ margin: 0, fontSize: 19, lineHeight: "30px", fontWeight: 400 }}>{photo.story}</blockquote> : <p style={{ margin: 0 }}>Nobody has told this photo&apos;s story yet.</p>}
              <div className="fpa-row">
                {editable ? <button className="fpa-btn fpa-btn--ink" onClick={() => setEditing(true)}><Icon name="edit" />Edit details</button> : null}
                <button className="fpa-btn" aria-pressed={mine} onClick={favourite}><Icon name="star" />{mine ? "Favourited" : "Favourite"}{photo.favouriteBy.length > (mine ? 1 : 0) ? <span className="fpa-badge">{photo.favouriteBy.length}</span> : null}</button>
                {can("photos.download") ? <button className="fpa-btn" onClick={download}><Icon name="download" />Original</button> : null}
                {can("photos.delete", photo) ? <button className="fpa-btn fpa-btn--ghost" onClick={removePhoto}><Icon name="trash" />Delete</button> : null}
              </div>
              <div style={{ fontSize: 13, lineHeight: "18px", fontWeight: 400 }}>Added by {uploader ? <Link href={uploader.id === me.id ? "/profile" : "/profile/" + uploader.id} style={{ color: "inherit", fontWeight: 600 }}>{uploader.name}</Link> : FORMER_MEMBER.toLowerCase()} on {new Date(photo.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}</div>
            </>
          )}
          {here.length > 0 ? <div className="fpa-row" role="status" style={{ marginTop: "auto" }}><span className="fpa-avatars">{here.map((m) => <Avatar key={m.id} member={m} small />)}</span><span>looking at this now</span></div> : null}
        </aside>
      </section>
      <section style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-7)", padding: "var(--space-7) var(--gutter)" }}>
        <div style={{ flex: "1 1 320px", minWidth: 0, display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <div className="fpa-row" style={{ justifyContent: "space-between" }}><div className="fpa-overline">In this photo</div><button className="fpa-btn fpa-btn--sm" aria-pressed={inIt} onClick={tagMe}><Icon name={inIt ? "check" : "person-add"} className="fpa-icon--sm" />{inIt ? "You're in this photo" : "That's me"}</button></div>
          <div className="fpa-row">{(editable ? names : photo.people).map((n) => <button key={n} className="fpa-chip" aria-pressed={photo.people.includes(n)} disabled={!editable} onClick={() => tag(n)}><Icon name="person" className="fpa-icon--sm" />{n}</button>)}</div>
          {!editable && photo.people.length === 0 ? <p style={{ margin: 0 }}>Nobody is named yet.</p> : null}
          {editable ? <p className="fpa-hint" style={{ margin: 0 }}>Choose a name to add or remove it. Missing someone? <Link href="/tree">Add them to the family tree</Link> first.</p> : null}
          <div className="fpa-overline" style={{ marginTop: "var(--space-4)" }}>In albums</div>
          <div className="fpa-row">
            {inAlbums.map((a) => <Link key={a.id} className="fpa-chip" href={"/albums/" + a.id} style={{ textDecoration: "none" }}><Icon name="album" className="fpa-icon--sm" />{a.title}</Link>)}
            {inAlbums.length === 0 ? <span className="fpa-muted">Not in an album yet.</span> : null}
            {addable.length ? <><label className="fpa-sr" htmlFor="ph-album">Add this photo to an album</label><select id="ph-album" className="fpa-select" style={{ width: "auto", height: 36, fontSize: 14 }} value="" onChange={(e) => { if (e.target.value) void intoAlbum(e.target.value); }}><option value="">Add to an album</option>{addable.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</select></> : null}
          </div>
        </div>
        <div className="fpa-fret" style={{ flex: "1 1 360px", minWidth: 0, background: "var(--surface-raised)", border: "1px solid var(--line)", padding: "var(--space-6) var(--space-5) var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          <div className="fpa-overline"><Icon name="comment" className="fpa-icon--sm" /> {comments.length} comment{comments.length === 1 ? "" : "s"}</div>
          <ul aria-live="polite" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
            {comments.map((c) => { const a = members.find((m) => m.id === c.authorId); return (
              <li key={c.id} style={{ display: "flex", gap: "var(--space-3)" }}>
                {a ? <Avatar member={a} /> : <span className="fpa-avatar" data-tone="neutral" aria-hidden="true"><Icon name="person" /></span>}
                <div style={{ flex: 1, minWidth: 0 }}><b style={{ fontWeight: 600, fontSize: 14 }}>{a?.name ?? FORMER_MEMBER}</b> <time className="fpa-muted" style={{ fontSize: 12 }} dateTime={new Date(c.createdAt).toISOString()}>{new Date(c.createdAt).toLocaleDateString()}</time><div style={{ overflowWrap: "anywhere", whiteSpace: "pre-line" }}>{c.body}</div></div>
                {c.authorId === me.id || can("members.manage") ? <button className="fpa-btn fpa-btn--icon fpa-btn--sm fpa-btn--ghost" aria-label={"Delete the comment by " + (a?.name ?? FORMER_MEMBER)} title="Delete comment" onClick={() => removeComment(c.id)}><Icon name="trash" className="fpa-icon--sm" /></button> : null}
              </li>
            ); })}
          </ul>
          {can("comments.write") ? <form onSubmit={comment} className="fpa-row"><div className="fpa-search" style={{ flex: 1 }}><label className="fpa-sr" htmlFor="pc">Add a comment</label><Icon name="comment" /><input id="pc" className="fpa-input" placeholder="Share what you remember" maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} /></div><button className="fpa-btn fpa-btn--ink" type="submit" disabled={!body.trim()}>Post</button></form> : <p className="fpa-muted" style={{ margin: 0 }}>Your role cannot comment.</p>}
        </div>
      </section>
    </main>
  );
}
