"use client";
import { useRef, useState } from "react";
import Icon from "@/components/Icon";
import { useArchive, useQueue } from "./ArchiveProvider";

const mb = (n: number) => (n / 1024 / 1024 >= 1 ? (n / 1024 / 1024).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");

export default function Uploader() {
  const { queue, can } = useArchive();
  const items = useQueue();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const allowed = can("photos.upload");
  const active = items.filter((i) => i.state === "waiting" || i.state === "preparing" || i.state === "uploading").length;

  return (
    <section className="fpa-pat fpa-pat--louvre fpa-pat--on-color" style={{ backgroundColor: "var(--sun)", color: "var(--on-sun)", padding: "var(--space-6) var(--gutter) var(--space-7)" }}>
      <div
        onDragOver={(e) => { if (allowed) { e.preventDefault(); setOver(true); } }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); if (allowed) queue.add(e.dataTransfer.files); }}
        style={{ border: `3px ${over ? "solid" : "dashed"} var(--on-sun)`, padding: "var(--space-5)", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--space-5) var(--space-6)" }}>
        <div style={{ flex: "999 1 340px", minWidth: 0 }}>
          <div className="fpa-overline" style={{ color: "var(--on-sun)" }}>Uploading to this folder</div>
          <h2 className="fpa-shout" style={{ margin: "var(--space-2) 0 0", fontSize: "clamp(32px, 4.6cqi, 60px)", lineHeight: 0.95, letterSpacing: "-0.04em" }}>Drop photos here</h2>
          <p style={{ margin: "var(--space-3) 0 var(--space-4)", maxWidth: 440, fontWeight: 400 }}>
            {allowed ? "JPEG, PNG, HEIC, TIFF and video up to 2 GB each. Originals are kept untouched, and exact copies are skipped." : "Your role can look at photos but not add them. Ask an Owner or Admin for Contributor access."}
          </p>
          <input ref={input} id="fpa-files" type="file" multiple accept="image/*,video/*" className="fpa-sr" disabled={!allowed} onChange={(e) => { if (e.target.files) queue.add(e.target.files); e.target.value = ""; }} />
          <div className="fpa-row">
            <button className="fpa-btn fpa-btn--ink" disabled={!allowed} onClick={() => input.current?.click()}><Icon name="photo" />Choose photos</button>
            {items.length > 0 && active === 0 ? <button className="fpa-btn" onClick={() => queue.clearFinished()}>Clear the list</button> : null}
            {active > 0 ? <span role="status" style={{ fontWeight: 600 }}>{active} still uploading</span> : null}
          </div>
        </div>
        {items.length > 0 ? (
          <ul aria-label="Uploads" style={{ flex: "1 1 340px", minWidth: 0, listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "var(--space-2)", maxHeight: 320, overflowY: "auto" }}>
            {items.map((i) => {
              const busy = i.state === "uploading" || i.state === "preparing" || i.state === "waiting";
              const pct = i.bytes ? Math.round((i.sent / i.bytes) * 100) : 0;
              const line = { waiting: "Waiting", preparing: "Checking for copies", uploading: `${mb(i.sent)} of ${mb(i.bytes)}`, done: "Added to this folder", duplicate: i.message, failed: i.message, cancelled: "Cancelled" }[i.state];
              return (
                <li key={i.id} className="fpa-upload" data-state={i.state === "done" ? "done" : i.state === "failed" ? "error" : "uploading"}>
                  <div className="fpa-ph" data-tone={i.state === "failed" ? "hibiscus" : "stage"} style={{ display: "grid" }}><Icon name={i.state === "done" ? "check" : i.state === "failed" ? "alert" : i.state === "duplicate" ? "album" : "photo"} /></div>
                  <div style={{ minWidth: 0 }}>
                    <div className="fpa-upload__name" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.name}</div>
                    <div className="fpa-upload__meta">{line}</div>
                    {busy ? <div className="fpa-progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={"Upload progress for " + i.name}><i style={{ width: pct + "%" }} /></div> : null}
                  </div>
                  {busy ? <button className="fpa-btn fpa-btn--icon fpa-btn--ghost fpa-btn--sm" aria-label={"Cancel " + i.name} onClick={() => queue.cancel(i.id)}><Icon name="close" /></button> : <span />}
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
