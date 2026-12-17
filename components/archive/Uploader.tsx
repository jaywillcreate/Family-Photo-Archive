"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import { useUi } from "@/components/ui/Feedback";
import { MAX_LABEL } from "@/lib/upload/prepare";
import { sizeLabel, space, type Space } from "@/lib/upload/space";
import { useArchive, useQueue } from "./ArchiveProvider";

/** The drop box. On an album page, pass the album so new photos land in it as well as in the library. */
export default function Uploader({ albumId, albumTitle }: { albumId?: string; albumTitle?: string } = {}) {
  const { store, queue, can } = useArchive();
  const ui = useUi();
  const items = useQueue();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [room, setRoom] = useState<Space>();
  const allowed = can("photos.upload");
  const active = items.filter((i) => i.state === "waiting" || i.state === "preparing" || i.state === "uploading");
  const failed = items.filter((i) => i.state === "failed" && queue.canRetry(i.id));
  const done = items.filter((i) => i.state === "done").length;
  const total = items.reduce((n, i) => n + (i.state === "failed" || i.state === "cancelled" || i.state === "duplicate" ? 0 : i.bytes), 0);
  const sent = items.reduce((n, i) => n + (i.state === "done" ? i.bytes : i.state === "uploading" ? i.sent : 0), 0);

  useEffect(() => { if (store.kind === "local") space().then(setRoom); }, [store, done]);
  // Leaving mid-upload loses the files still waiting, so the browser asks first.
  useEffect(() => {
    if (active.length === 0) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [active.length]);
  // A photo copied from another app can be pasted straight in.
  useEffect(() => {
    if (!allowed) return;
    const paste = (e: ClipboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"));
      if (files.length) { e.preventDefault(); queue.add(files, albumId); ui.toast(`${files.length} pasted file${files.length === 1 ? "" : "s"} added to the uploads`); }
    };
    window.addEventListener("paste", paste); return () => window.removeEventListener("paste", paste);
  }, [allowed, queue, ui, albumId]);

  const low = room && room.free < 200 * 1024 ** 2;
  return (
    <section id="upload" className="fpa-pat fpa-pat--fan fpa-pat--on-color" style={{ backgroundColor: "var(--sun)", color: "var(--on-sun)", padding: "var(--space-6) var(--gutter) var(--space-7)", scrollMarginTop: "var(--space-4)" }}>
      <div
        onDragOver={(e) => { if (allowed) { e.preventDefault(); setOver(true); } }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
        onDrop={(e) => { e.preventDefault(); setOver(false); if (allowed && e.dataTransfer.files.length) queue.add(e.dataTransfer.files, albumId); }}
        style={{ border: `2px ${over ? "solid" : "dashed"} var(--on-sun)`, background: over ? "rgba(20,17,8,.08)" : "var(--sun)", padding: "var(--space-5)", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--space-5) var(--space-6)", transition: "background-color .12s ease" }}>
        <div style={{ flex: "999 1 340px", minWidth: 0 }}>
          <div className="fpa-overline" style={{ color: "var(--on-sun)" }}>{albumTitle ? `Uploading to "${albumTitle}" and the library` : "Uploading to the library"}</div>
          <h2 className="fpa-shout" style={{ margin: "var(--space-2) 0 0", fontSize: "clamp(32px, 4.6cqi, 60px)", lineHeight: 0.95, letterSpacing: "-0.04em" }}>{over ? "Let go to add them" : "Drop photos here"}</h2>
          <p style={{ margin: "var(--space-3) 0 var(--space-4)", maxWidth: 460, fontWeight: 400 }}>
            {allowed ? `JPEG, PNG, HEIC, TIFF and video, up to ${MAX_LABEL} each. Drop, choose or paste them. Originals are kept untouched, and exact copies are skipped.` : "Your role can look at photos but not add them. Ask an Owner or Admin for Contributor access."}
          </p>
          <input ref={input} id="fpa-files" type="file" multiple accept="image/*,video/*" className="fpa-sr" disabled={!allowed} onChange={(e) => { if (e.target.files) queue.add(e.target.files, albumId); e.target.value = ""; }} />
          <div className="fpa-row">
            <button className="fpa-btn fpa-btn--ink" disabled={!allowed} onClick={() => input.current?.click()}><Icon name="photo" />Choose photos</button>
            {failed.length > 0 ? <button className="fpa-btn" onClick={() => queue.retryFailed()}><Icon name="restore" />Try {failed.length} again</button> : null}
            {items.length > 0 && active.length === 0 ? <button className="fpa-btn fpa-btn--ghost" onClick={() => queue.clearFinished()}>Clear the list</button> : null}
          </div>
          {active.length > 0 ? (
            <div role="status" style={{ marginTop: "var(--space-4)", maxWidth: 460 }}>
              <b style={{ fontWeight: 600 }}>{active.length} still uploading</b>, {sizeLabel(sent)} of {sizeLabel(total)}
              <div className="fpa-progress" style={{ background: "rgba(20,17,8,.16)", boxShadow: "none" }}><i style={{ width: (total ? Math.round((sent / total) * 100) : 0) + "%", background: "var(--on-sun)" }} /></div>
            </div>
          ) : null}
          {allowed && room ? (
            <p className="fpa-hint" style={{ margin: "var(--space-4) 0 0", color: "var(--on-sun)", display: "flex", gap: "var(--space-2)", alignItems: "center", fontWeight: low ? 600 : 400 }}>
              <Icon name={low ? "alert" : "storage"} className="fpa-icon--sm" />{sizeLabel(room.free)} free in this browser{low ? ". Running low: large files may be refused." : room.kept ? ", and the browser has agreed to keep it." : "."}
            </p>
          ) : null}
        </div>
        {items.length > 0 ? (
          <ul aria-label="Uploads" style={{ flex: "1 1 340px", minWidth: 0, listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "var(--space-2)", maxHeight: 320, overflowY: "auto" }}>
            {items.map((i) => {
              const busy = i.state === "uploading" || i.state === "preparing" || i.state === "waiting";
              const pct = i.bytes ? Math.round((i.sent / i.bytes) * 100) : 0;
              const line = { waiting: "Waiting", preparing: "Checking for copies", uploading: `${sizeLabel(i.sent)} of ${sizeLabel(i.bytes)}`, done: i.albumId ? "Added to the album and the library" : "Added to the library", duplicate: i.message, failed: i.message, cancelled: "Cancelled" }[i.state];
              return (
                <li key={i.id} className="fpa-upload" data-state={i.state === "done" ? "done" : i.state === "failed" ? "error" : "uploading"}>
                  <div className="fpa-ph" data-tone={i.state === "failed" ? "hibiscus" : "stage"} style={{ display: "grid" }}><Icon name={i.state === "done" ? "check" : i.state === "failed" ? "alert" : i.state === "duplicate" ? "album" : "photo"} /></div>
                  <div style={{ minWidth: 0 }}>
                    <div className="fpa-upload__name" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.name}</div>
                    <div className="fpa-upload__meta" style={{ overflowWrap: "anywhere" }}>{line}</div>
                    {busy ? <div className="fpa-progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={"Upload progress for " + i.name}><i style={{ width: pct + "%" }} /></div> : null}
                  </div>
                  {busy ? <button className="fpa-btn fpa-btn--icon fpa-btn--ghost fpa-btn--sm" aria-label={"Cancel " + i.name} onClick={() => queue.cancel(i.id)}><Icon name="close" /></button>
                    : i.state === "failed" && queue.canRetry(i.id) ? <button className="fpa-btn fpa-btn--icon fpa-btn--ghost fpa-btn--sm" aria-label={"Try " + i.name + " again"} title="Try again" onClick={() => queue.retry(i.id)}><Icon name="restore" /></button> : <span />}
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
