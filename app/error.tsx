"use client";
import Link from "next/link";
import { useEffect } from "react";
import Icon from "@/components/Icon";

/** Shown in place of a screen that crashed, so one broken page never takes the whole site down. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main id="main" style={{ padding: "var(--space-7) var(--gutter)", flex: 1 }}>
      <div className="fpa-empty" role="alert" style={{ maxWidth: 560, margin: "0 auto" }}>
        <span className="fpa-empty__mark" style={{ background: "var(--hibiscus)", color: "var(--on-hibiscus)" }}><Icon name="alert" className="fpa-icon--xl" /></span>
        <div className="fpa-empty__title">This page hit a problem</div>
        <p>Nothing in the archive was lost. Try the page again, or go back to the start.</p>
        <div className="fpa-row" style={{ justifyContent: "center" }}>
          <button className="fpa-btn fpa-btn--ink" onClick={reset}><Icon name="restore" />Try again</button>
          <Link className="fpa-btn" href="/"><Icon name="home" />Home</Link>
        </div>
      </div>
    </main>
  );
}
