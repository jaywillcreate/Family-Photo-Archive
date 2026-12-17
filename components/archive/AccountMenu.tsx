"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import Icon from "@/components/Icon";
import { useUi } from "@/components/ui/Feedback";
import { Avatar, useArchiveMaybe } from "./ArchiveProvider";
import ProfileDialog, { useProfileRules } from "./ProfileDialog";

const cap = (r: string) => r[0].toUpperCase() + r.slice(1);

/**
 * The avatar in the header and what opens under it: your profile, switching between profiles
 * (local mode, where there is no sign-in yet), adding one, and the light or dark theme.
 */
export default function AccountMenu() {
  const archive = useArchiveMaybe();
  if (!archive) return <span className="fpa-avatar fpa-skel" aria-hidden="true" />;
  return <Menu />;
}

function Menu() {
  const { store, me, members, setMe } = useArchiveMaybe()!;
  const { theme, setTheme, toast } = useUi();
  const { mayAdd } = useProfileRules();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<"add" | "edit" | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open]);

  const dark = theme === "dark" || (theme === "system" && typeof document !== "undefined" && document.documentElement.dataset.theme === "dark");
  const switchTo = (id: string, name: string) => { setMe(id); setOpen(false); toast(`You are now using the archive as ${name}`); };

  return (
    <div className="fpa-account" ref={box}>
      <button ref={button} type="button" className="fpa-account__btn" aria-haspopup="true" aria-expanded={open} aria-controls={open ? menuId : undefined} aria-label={`Account menu, ${me.name}`} onClick={() => setOpen(!open)}>
        <Avatar member={me} />
      </button>
      {open ? (
        <div id={menuId} className="fpa-menu" role="group" aria-label="Account">
          <div className="fpa-account__who">
            <Avatar member={me} size="lg" />
            <div style={{ minWidth: 0 }}><b>{me.name}</b><span className="fpa-badge" data-role={me.role}>{cap(me.role)}</span></div>
          </div>
          <Link href="/profile"><Icon name="person" />Your profile</Link>
          <button type="button" onClick={() => { setOpen(false); setDialog("edit"); }}><Icon name="edit" />Edit profile</button>
          <hr />
          {store.kind === "local" && members.length > 1 ? (
            <>
              <div className="fpa-menu__label" id={menuId + "-sw"}>Switch profile</div>
              <div role="radiogroup" aria-labelledby={menuId + "-sw"} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {members.map((m) => (
                  <button key={m.id} type="button" role="radio" aria-checked={m.id === me.id} onClick={() => (m.id === me.id ? setOpen(false) : switchTo(m.id, m.name))}>
                    <Avatar member={m} small /><span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</span>
                    <span className="fpa-muted" style={{ fontSize: 12, marginLeft: "auto" }}>{cap(m.role)}</span>
                  </button>
                ))}
              </div>
            </>
          ) : null}
          {mayAdd ? <button type="button" onClick={() => { setOpen(false); setDialog("add"); }}><Icon name="person-add" />Add a profile</button> : null}
          <hr />
          <button type="button" role="switch" aria-checked={dark} onClick={() => setTheme(dark ? "light" : "dark")}><Icon name={dark ? "eye" : "eye-off"} />{dark ? "Use the light theme" : "Use the dark theme"}</button>
          <Link href="/portal/members"><Icon name="people" />Members and roles</Link>
          <Link href="/portal/settings"><Icon name="settings" />Settings</Link>
        </div>
      ) : null}
      {dialog === "edit" ? <ProfileDialog member={me} onClose={() => setDialog(null)} /> : null}
      {dialog === "add" ? <ProfileDialog onClose={() => setDialog(null)} onSaved={(m) => router.push("/profile/" + m.id)} /> : null}
    </div>
  );
}
