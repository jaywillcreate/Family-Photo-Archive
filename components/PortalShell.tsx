"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import AccountMenu from "./archive/AccountMenu";
import { useArchive, useLive } from "./archive/ArchiveProvider";

type Item = { href: string; icon: string; label: string; short?: string; badge?: string; tab?: boolean };
const MANAGE: Item[] = [
  { href: "/portal/members", icon: "people", label: "Members", tab: true },
  { href: "/portal/members#matrix", icon: "key", label: "Permissions" },
  { href: "/portal/activity", icon: "clock", label: "Activity log" },
  { href: "/portal/settings", icon: "settings", label: "Settings" },
];
export const size = (n: number) => (n >= 1024 ** 3 ? (n / 1024 ** 3).toFixed(1) + " GB" : n >= 1024 ** 2 ? (n / 1024 ** 2).toFixed(1) + " MB" : Math.round(n / 1024) + " KB");

function NavItem({ item, path }: { item: Item; path: string }) {
  const current = item.href === path;
  return (
    <Link className="fpa-nav-item" href={item.href} title={item.label} data-tab={item.tab ? "true" : undefined} aria-current={current ? "page" : undefined}>
      <Icon name={item.icon} />
      <span className="fpa-nav-item__label">
        {item.short ? <>{item.short}<span className="fpa-hide-sm">{item.label.slice(item.short.length)}</span></> : item.label}
      </span>
      {item.badge ? <span className="fpa-badge">{item.badge}<span className="fpa-sr"> waiting</span></span> : null}
    </Link>
  );
}

export default function PortalShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { me } = useArchive();
  const photos = useLive((s) => s.listPhotos(), ["photos"]) ?? [];
  const [q, setQ] = useState("");
  const [quota, setQuota] = useState<number>();
  const waiting = photos.filter((p) => p.needsReview).length, bytes = photos.reduce((n, p) => n + p.bytes, 0);
  useEffect(() => { navigator.storage?.estimate?.().then((e) => setQuota(e.quota)).catch(() => {}); }, []);
  const used = quota ? Math.min(100, Math.round((bytes / quota) * 100)) : 0;
  const search = (e: React.FormEvent) => { e.preventDefault(); router.push("/portal/library" + (q.trim() ? "?q=" + encodeURIComponent(q.trim()) : "")); };

  const MAIN: Item[] = [
    { href: "/", icon: "home", label: "Family site" },
    { href: "/portal", icon: "grid", label: "Overview", tab: true },
    { href: "/portal/library", icon: "photo", label: "Library", tab: true },
    { href: "/portal/review", icon: "scan", label: "Review queue", short: "Review", badge: waiting ? String(waiting) : undefined, tab: true },
    { href: "/tree", icon: "tree", label: "Family tree" },
    { href: "/slideshows/nanis-90-years", icon: "slideshow", label: "Slideshows" },
  ];
  return (
    <div className="fpa-app">
      <nav className="fpa-side" aria-label="Portal">
        <Link href="/" className="fpa-side__brand" style={{ color: "inherit", textDecoration: "none" }}>
          <span className="fpa-only-lg">Family Photo Archive</span>
          <span className="fpa-below-lg">FPA</span>
        </Link>
        {MAIN.map((i) => <NavItem key={i.label} item={i} path={path} />)}
        <div className="fpa-side__group">Manage</div>
        {MANAGE.map((i) => <NavItem key={i.label} item={i} path={path} />)}
        <Link className="fpa-nav-item fpa-only-sm" href="/portal/settings" data-tab="true" aria-current={path === "/portal/settings" ? "page" : undefined}><Icon name="more" /><span className="fpa-nav-item__label">More</span></Link>
        <div className="fpa-meter">
          <Icon name="storage" className="fpa-icon--sm" /> {size(bytes)} in {photos.length} photo{photos.length === 1 ? "" : "s"}
          {quota ? <div className="fpa-progress" role="progressbar" aria-valuenow={used} aria-valuemin={0} aria-valuemax={100} aria-label="Share of this browser's storage used by photos"><i style={{ width: Math.max(used, 1) + "%" }} /></div> : null}
        </div>
      </nav>
      <div className="fpa-main" style={{ display: "flex", flexDirection: "column" }}>
        <div className="fpa-top" style={{ position: "relative", zIndex: 20 }}>
          <Link className="fpa-nav__brand fpa-only-sm" href="/" style={{ color: "var(--ink)" }}>Family Photo Archive</Link>
          <form className="fpa-search fpa-hide-sm" role="search" onSubmit={search} style={{ flex: "1 1 240px", maxWidth: 420 }}>
            <label className="fpa-sr" htmlFor="ps">Search the archive</label>
            <Icon name="search" />
            <input id="ps" className="fpa-input" type="search" enterKeyHint="search" placeholder="Search the archive" value={q} onChange={(e) => setQ(e.target.value)} />
          </form>
          <span className="fpa-spacer" />
          <span className="fpa-hide-sm" style={{ display: "inline-flex" }}><span className="fpa-badge" data-role={me.role} style={{ textTransform: "capitalize" }}>{me.role}</span></span>
          <Link className="fpa-btn fpa-btn--icon fpa-btn--ghost fpa-only-sm" href="/portal/library" aria-label="Search the library"><Icon name="search" /></Link>
          <Link className="fpa-btn fpa-btn--icon fpa-btn--ghost" href="/portal/activity" aria-label="Activity log"><Icon name="bell" /></Link>
          <AccountMenu />
        </div>
        <div id="main" style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0, overflow: "hidden" }}>{children}</div>
      </div>
    </div>
  );
}
