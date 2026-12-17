"use client";
import Link from "next/link";
import Icon from "@/components/Icon";
import { Avatar, FORMER_MEMBER, useArchive, useLive } from "./ArchiveProvider";

export default function ActivityView() {
  const { members, can } = useArchive();
  const log = useLive((s) => s.listActivity(100), ["activity"]) ?? [];
  const ok = can("members.manage");
  return (
    <section style={{ padding: "var(--space-6) var(--gutter) var(--space-7)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      <div><div className="fpa-overline">Portal</div><h1 className="fpa-shout" style={{ margin: "var(--space-2) 0 0", fontSize: "clamp(32px, 4.6cqi, 60px)", lineHeight: 0.95, letterSpacing: "-0.04em" }}>Activity log</h1></div>
      {!ok ? (
        <div className="fpa-empty"><span className="fpa-empty__mark"><Icon name="lock" className="fpa-icon--xl" /></span><div className="fpa-empty__title">For Owners and Admins</div><p>The activity log shows who changed what. Your role cannot read it.</p><Link className="fpa-btn" href="/portal/members#matrix"><Icon name="key" />See what each role can do</Link></div>
      ) : log.length === 0 ? (
        <div className="fpa-empty" role="status"><span className="fpa-empty__mark"><Icon name="clock" className="fpa-icon--xl" /></span><div className="fpa-empty__title">Nothing yet</div><p>Uploads, edits, comments, profile changes and deletions show up here as they happen.</p></div>
      ) : (
        <ul className="fpa-feed" aria-live="polite" style={{ background: "var(--surface-raised)", border: "1px solid var(--line)", padding: "0 var(--space-5)" }}>
          {log.map((a) => { const m = members.find((x) => x.id === a.actorId); return (
            <li key={a.id}>{m ? <Avatar member={m} /> : <span className="fpa-avatar" data-tone="neutral" aria-hidden="true"><Icon name="person" /></span>}<div style={{ overflowWrap: "anywhere" }}><b>{m?.name ?? FORMER_MEMBER}</b> {a.verb} {a.photoId ? <Link href={"/photos/" + a.photoId}><b>{a.detail}</b></Link> : <b>{a.detail}</b>}</div><time dateTime={new Date(a.createdAt).toISOString()}>{new Date(a.createdAt).toLocaleString()}</time></li>
          ); })}
        </ul>
      )}
    </section>
  );
}
