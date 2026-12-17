"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { size } from "@/components/PortalShell";
import { useUi, type Theme } from "@/components/ui/Feedback";
import { MAX_LABEL } from "@/lib/upload/prepare";
import { keepSafe, space as readSpace, type Space } from "@/lib/upload/space";
import { Avatar, useArchive, useLive } from "./ArchiveProvider";
import ProfileDialog, { useProfileRules, useRemoveProfile } from "./ProfileDialog";

const THEMES: { id: Theme; label: string; icon: string }[] = [
  { id: "light", label: "Light", icon: "eye" }, { id: "dark", label: "Dark", icon: "eye-off" }, { id: "system", label: "Match my device", icon: "settings" },
];

export default function SettingsView() {
  const { store, queue, me, members, can } = useArchive();
  const ui = useUi();
  const rules = useProfileRules();
  const remove = useRemoveProfile();
  const photos = useLive((s) => s.listPhotos(), ["photos"]) ?? [];
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [space, setSpace] = useState<Space>();
  useEffect(() => { readSpace().then(setSpace); }, [photos.length]);
  const bytes = photos.reduce((n, p) => n + p.bytes, 0);
  const pct = space ? Math.min(100, Math.round((space.usage / space.quota) * 100)) : undefined;
  async function protect() {
    const kept = await keepSafe(); setSpace(await readSpace());
    ui.toast(kept ? "The browser will keep the archive and not clear it on its own" : "The browser declined for now. It usually agrees once the site is bookmarked, installed or used often.", kept ? "ok" : "error");
  }

  async function backup() {
    const data = await ui.run(async () => store.exportData?.(), "The backup was not made");
    if (!data) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = `family-photo-archive-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    ui.toast("Backup downloaded. It holds profiles, captions and comments, not the picture files.");
  }
  async function reset() {
    const uploading = queue.busy;
    const ok = await ui.confirm({
      title: uploading ? "Stop the uploads and start over?" : "Start over with the sample archive?", confirm: "Delete everything here", danger: true,
      body: <>{uploading ? <p style={{ margin: 0, fontWeight: 600 }}>Photos are still uploading. They will be stopped and discarded.</p> : null}<p style={{ margin: 0 }}>Every photo you uploaded in this browser, every profile you added or changed, and all comments and activity are deleted. The family tree goes back to the sample one, and the sample photos and five sample profiles come back.</p><p style={{ margin: 0 }}>Download a backup first if you want to keep the details. This cannot be undone.</p></>,
    });
    if (!ok) return;
    setBusy(true);
    // Uploads still in flight would write into the archive after it was cleared, so they are stopped first and waited for.
    const done = await ui.run(async () => { await queue.cancelAll(); await store.reset?.(); return true; }, "The archive was not reset");
    setBusy(false);
    if (done) ui.toast("The sample archive is back");
  }

  return (
    <>
      <section className="fpa-pat fpa-pat--louvre fpa-pat--on-color" style={{ backgroundColor: "var(--sun)", color: "var(--on-sun)", padding: "var(--space-6) var(--gutter)" }}>
        <div className="fpa-overline" style={{ color: "var(--on-sun)" }}>Portal</div>
        <h1 className="fpa-shout" style={{ margin: "var(--space-2) 0 0", fontSize: "clamp(40px, 6.2cqi, 84px)", lineHeight: 0.92, letterSpacing: "-0.04em" }}>Settings</h1>
      </section>
      <section className="fpa-settings" style={{ padding: "var(--space-6) var(--gutter) var(--space-7)" }}>
        <div className="fpa-card fpa-fret">
          <h2>Your profile</h2>
          <div className="fpa-row"><Avatar member={me} size="lg" /><div style={{ minWidth: 0 }}><div style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{me.name}</div><span className="fpa-badge" data-role={me.role} style={{ textTransform: "capitalize" }}>{me.role}</span></div></div>
          <p>Your name, picture and the few words about you are shown to the family on your profile page.</p>
          <div className="fpa-row" style={{ marginTop: "auto" }}>
            <button className="fpa-btn fpa-btn--ink" onClick={() => setEditing(true)}><Icon name="edit" />Edit profile</button>
            <Link className="fpa-btn" href="/profile"><Icon name="person" />Open profile</Link>
            {rules.mayRemove(me) ? <button className="fpa-btn fpa-btn--ghost" style={{ color: "var(--pepper)" }} onClick={() => remove(me)}><Icon name="trash" />Remove profile</button> : null}
          </div>
          {!rules.mayRemove(me) && rules.whyNotRemove(me) ? <span className="fpa-hint">Your profile cannot be removed yet. {rules.whyNotRemove(me)}</span> : null}
        </div>

        <div className="fpa-card fpa-fret">
          <h2>Appearance</h2>
          <p>Choose how the archive looks on this device.</p>
          <div className="fpa-seg" role="group" aria-label="Theme" style={{ alignSelf: "flex-start", flexWrap: "wrap" }}>
            {THEMES.map((t) => <button key={t.id} type="button" aria-pressed={ui.theme === t.id} onClick={() => ui.setTheme(t.id)}><Icon name={t.icon} className="fpa-icon--sm" />{t.label}</button>)}
          </div>
        </div>

        <div className="fpa-card fpa-fret">
          <h2>Storage</h2>
          <p><b style={{ fontWeight: 600 }}>{photos.length} photo{photos.length === 1 ? "" : "s"}</b>, {size(bytes)} of originals, shared by {members.length} profile{members.length === 1 ? "" : "s"}.</p>
          {pct !== undefined ? <div><div className="fpa-progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Browser storage used"><i style={{ width: Math.max(pct, 1) + "%" }} /></div><span className="fpa-hint">{size(space?.usage ?? 0)} used of about {size(space?.quota ?? 0)} this browser allows the site. One file can be up to {MAX_LABEL}.</span></div> : <span className="fpa-hint">One file can be up to {MAX_LABEL}.</span>}
          {store.kind === "local" && space ? (
            <div className="fpa-row">
              <span className="fpa-badge" data-role={space.kept ? "editor" : "viewer"}><Icon name={space.kept ? "shield" : "info"} className="fpa-icon--sm" />{space.kept ? "Protected from automatic clearing" : "Not yet protected"}</span>
              {!space.kept ? <button className="fpa-btn fpa-btn--sm" onClick={protect}><Icon name="shield" className="fpa-icon--sm" />Protect the archive</button> : null}
            </div>
          ) : null}
          <div className="fpa-alert" data-tone={store.kind === "local" ? "warning" : "success"} style={{ maxWidth: "none" }}>
            <Icon name={store.kind === "local" ? "info" : "check"} />
            {store.kind === "local"
              ? <div><b>Kept in this browser only</b>Nothing here is shared with the family yet, and clearing the browser&apos;s data deletes it. The shared archive needs the Supabase project set up (see the README).</div>
              : <div><b>Shared archive</b>Photos and profiles are stored in the family&apos;s Supabase project and update live for everyone.</div>}
          </div>
        </div>

        {store.kind === "local" ? (
          <div className="fpa-card fpa-fret">
            <h2>Backup and reset</h2>
            <p>A backup is one file with every profile, caption, name and comment. The picture files themselves are not in it.</p>
            <div className="fpa-row" style={{ marginTop: "auto" }}>
              <button className="fpa-btn" onClick={backup}><Icon name="download" />Download a backup</button>
              {can("site.settings") ? <button className="fpa-btn fpa-btn--danger" onClick={reset} disabled={busy} aria-busy={busy}><Icon name="restore" />{busy ? "Resetting" : "Reset to the samples"}</button> : null}
            </div>
            {!can("site.settings") ? <span className="fpa-hint">Only an Owner can reset the archive.</span> : null}
          </div>
        ) : null}
      </section>
      {editing ? <ProfileDialog member={me} onClose={() => setEditing(false)} /> : null}
    </>
  );
}
