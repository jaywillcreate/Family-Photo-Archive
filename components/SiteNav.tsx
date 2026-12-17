"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";

const LINKS = [
  { href: "/", label: "Home", match: (p: string) => p === "/" },
  { href: "/albums/berbice-before-we-left", label: "Albums", match: (p: string) => p.startsWith("/albums") || p.startsWith("/photos") },
  { href: "/tree", label: "Family tree", match: (p: string) => p.startsWith("/tree") },
  { href: "/slideshows/nanis-90-years", label: "Slideshows", match: (p: string) => p.startsWith("/slideshows") },
  { href: "/portal", label: "Portal", match: (p: string) => p.startsWith("/portal") },
];

export default function SiteNav() {
  const path = usePathname();
  return (
    <div style={{ padding: "var(--space-4) var(--nav-x, var(--space-5)) 0", maxWidth: 1344, width: "100%", margin: "0 auto", boxSizing: "border-box" }}>
      <header className="fpa-nav">
        <Link className="fpa-nav__brand" href="/">Family Photo Archive</Link>
        <nav className="fpa-nav__links fpa-hide-sm" aria-label="Main">
          {LINKS.map((l) => (
            <Link key={l.href} className="fpa-nav__link" href={l.href} aria-current={l.match(path) ? "page" : undefined}>{l.label}</Link>
          ))}
        </nav>
        <div className="fpa-search fpa-hide-sm">
          <label className="fpa-sr" htmlFor="q">Search</label>
          <Icon name="search" />
          <input id="q" className="fpa-input" placeholder="Search names, places, years" />
        </div>
        <button className="fpa-nav__btn fpa-only-sm" aria-label="Search"><Icon name="search" /></button>
        <button className="fpa-nav__btn fpa-hide-sm" data-dot="true" aria-label="Notifications, 3 new"><Icon name="bell" /></button>
        <Link href="/profile" aria-label="Your profile" style={{ textDecoration: "none", display: "inline-flex" }}>
          <span className="fpa-avatar" data-tone="hibiscus">NK</span>
        </Link>
        <button className="fpa-nav__btn fpa-only-sm" aria-label="Menu"><Icon name="list" /></button>
      </header>
    </div>
  );
}
