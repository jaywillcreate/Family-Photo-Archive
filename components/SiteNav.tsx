"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  useEffect(() => setOpen(false), [path]);
  const search = (e: React.FormEvent) => { e.preventDefault(); router.push("/portal/library" + (q.trim() ? "?q=" + encodeURIComponent(q.trim()) : "")); };
  return (
    <div style={{ padding: "var(--space-4) var(--nav-x, var(--space-5)) 0", maxWidth: 1344, width: "100%", margin: "0 auto", boxSizing: "border-box" }}>
      <header className="fpa-nav">
        <Link className="fpa-nav__brand" href="/">Family Photo Archive</Link>
        <nav className="fpa-nav__links fpa-hide-sm" aria-label="Main">
          {LINKS.map((l) => (
            <Link key={l.href} className="fpa-nav__link" href={l.href} aria-current={l.match(path) ? "page" : undefined}>{l.label}</Link>
          ))}
        </nav>
        <form className="fpa-search fpa-hide-sm" role="search" onSubmit={search}>
          <label className="fpa-sr" htmlFor="q">Search</label>
          <Icon name="search" />
          <input id="q" className="fpa-input" placeholder="Search names, places, years" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        <Link className="fpa-nav__btn fpa-only-sm" href="/portal/library" aria-label="Search the library"><Icon name="search" /></Link>
        <Link className="fpa-nav__btn fpa-hide-sm" href="/portal/activity" aria-label="Activity"><Icon name="bell" /></Link>
        <Link href="/profile" aria-label="Your profile" style={{ textDecoration: "none", display: "inline-flex" }}>
          <span className="fpa-avatar" data-tone="hibiscus">NK</span>
        </Link>
        <button className="fpa-nav__btn fpa-only-sm" aria-label="Menu" aria-expanded={open} aria-controls="fpa-menu" onClick={() => setOpen(!open)}><Icon name={open ? "close" : "list"} /></button>
        {open ? (
          <nav id="fpa-menu" className="fpa-only-sm" aria-label="Menu" style={{ flex: "1 1 100%", display: "flex", flexDirection: "column", gap: 2, paddingTop: "var(--space-2)", borderTop: "1px solid rgba(251,244,230,.22)" }}>
            {LINKS.map((l) => (
              <Link key={l.href} className="fpa-nav__link" href={l.href} aria-current={l.match(path) ? "page" : undefined} style={{ padding: "12px 14px", fontSize: 12 }}>{l.label}</Link>
            ))}
          </nav>
        ) : null}
      </header>
    </div>
  );
}
