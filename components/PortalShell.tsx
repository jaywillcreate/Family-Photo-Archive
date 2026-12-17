"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";
import RoleSwitcher from "./archive/RoleSwitcher";
import { useArchive } from "./archive/ArchiveProvider";

type Item = { href: string; icon: string; label: string; short?: string; badge?: string; tab?: boolean };
const MAIN: Item[] = [
  { href: "/", icon: "home", label: "Family site" },
  { href: "/portal", icon: "grid", label: "Overview", tab: true },
  { href: "/portal/library", icon: "photo", label: "Library", tab: true },
  { href: "/portal/review", icon: "scan", label: "Review queue", short: "Review", badge: "12", tab: true },
  { href: "/tree", icon: "tree", label: "Family tree" },
  { href: "/slideshows/nanis-90-years", icon: "slideshow", label: "Slideshows" },
];
const MANAGE: Item[] = [
  { href: "/portal/members", icon: "people", label: "Members", tab: true },
  { href: "/portal/members#matrix", icon: "key", label: "Permissions" },
  { href: "/portal/activity", icon: "clock", label: "Activity log" },
  { href: "/portal/settings", icon: "settings", label: "Settings" },
];

function NavItem({ item, path }: { item: Item; path: string }) {
  const current = item.href === path;
  return (
    <Link className="fpa-nav-item" href={item.href} title={item.label} data-tab={item.tab ? "true" : undefined} aria-current={current ? "page" : undefined}>
      <Icon name={item.icon} />
      <span className="fpa-nav-item__label">
        {item.short ? <>{item.short}<span className="fpa-hide-sm">{item.label.slice(item.short.length)}</span></> : item.label}
      </span>
      {item.badge ? <span className="fpa-badge">{item.badge}</span> : null}
    </Link>
  );
}

export default function PortalShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { me } = useArchive();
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
        <Link className="fpa-nav-item fpa-only-sm" href="/portal/settings" data-tab="true"><Icon name="more" /><span className="fpa-nav-item__label">More</span></Link>
        <div className="fpa-meter">
          <Icon name="storage" className="fpa-icon--sm" /> 38.2 GB of 100 GB used
          <div className="fpa-progress" role="progressbar" aria-valuenow={38} aria-valuemin={0} aria-valuemax={100} aria-label="Storage used"><i style={{ width: "38%" }} /></div>
        </div>
      </nav>
      <div className="fpa-main" style={{ overflow: "hidden" }}>
        <div className="fpa-top">
          <Link className="fpa-nav__brand fpa-only-sm" href="/" style={{ color: "var(--ink)" }}>Family Photo Archive</Link>
          <div className="fpa-search fpa-hide-sm" style={{ flex: "1 1 240px", maxWidth: 420 }}>
            <label className="fpa-sr" htmlFor="ps">Search</label>
            <Icon name="search" />
            <input id="ps" className="fpa-input" placeholder="Search the archive" />
          </div>
          <span className="fpa-spacer fpa-hide-sm" />
          <RoleSwitcher />
          <span className="fpa-hide-sm" style={{ display: "inline-flex" }}><span className="fpa-badge" data-role={me.role} style={{ textTransform: "capitalize" }}>{me.role}</span></span>
          <button className="fpa-btn fpa-btn--icon fpa-btn--ghost fpa-only-sm" aria-label="Search"><Icon name="search" /></button>
          <button className="fpa-btn fpa-btn--icon fpa-btn--ghost" aria-label="Notifications"><Icon name="bell" /></button>
          <Link href="/profile" aria-label="Your profile" style={{ textDecoration: "none", display: "inline-flex" }}><span className="fpa-avatar" data-tone={me.tone}>{me.initials}</span></Link>
        </div>
        {children}
      </div>
    </div>
  );
}
