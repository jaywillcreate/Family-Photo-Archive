"use client";
import { useArchive } from "./ArchiveProvider";

/** Local mode only: lets one person try the site as each relative, since there is no sign-in yet. */
export default function RoleSwitcher() {
  const { store, me, members, setMe } = useArchive();
  if (store.kind !== "local") return null;
  return (
    <>
      <label className="fpa-sr" htmlFor="fpa-as">View as</label>
      <select id="fpa-as" className="fpa-select" style={{ width: "auto", height: 40 }} value={me.id} onChange={(e) => setMe(e.target.value)}>
        {members.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.role})</option>)}
      </select>
    </>
  );
}
