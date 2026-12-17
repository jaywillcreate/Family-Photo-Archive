import Link from "next/link";
import Icon from "@/components/Icon";
import SiteNav from "@/components/SiteNav";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <SiteNav />
      <main id="main" style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <section className="fpa-pat fpa-pat--weave fpa-pat--on-dark" style={{ backgroundColor: "var(--stage)", color: "var(--on-stage)", marginTop: "var(--space-4)", padding: "var(--space-8) var(--gutter)", display: "flex", flexDirection: "column", gap: "var(--space-4)", alignItems: "flex-start", flex: 1 }}>
          <div className="fpa-overline" style={{ color: "var(--on-stage)" }}>Error 404</div>
          <h1 className="fpa-shout" style={{ margin: 0, fontSize: "clamp(44px, 8cqi, 112px)", lineHeight: 0.92, letterSpacing: "-0.04em", color: "var(--sun)" }}>Not in the album</h1>
          <p style={{ margin: 0, maxWidth: 460, fontWeight: 400 }}>This page does not exist, or it was moved. The photos are all still where you left them.</p>
          <div className="fpa-row">
            <Link className="fpa-btn fpa-btn--accent" href="/"><Icon name="home" />Home</Link>
            <Link className="fpa-btn" href="/portal/library"><Icon name="photo" />Open the library</Link>
          </div>
        </section>
      </main>
    </>
  );
}
