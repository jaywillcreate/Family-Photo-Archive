"use client";
import Icon from "@/components/Icon";
import type { Photo } from "@/lib/data/types";

/** The hibiscus that sits in the corner of the big coloured panels. Decoration only. */
export function Flower({ size = 280, style }: { size?: number; style?: React.CSSProperties }) {
  const petal = "M0 0 C-52 -44 -46 -128 0 -150 C46 -128 52 -44 0 0Z";
  return (
    <svg aria-hidden="true" className="fpa-flower" viewBox="-160 -160 320 320" style={{ position: "absolute", width: size, height: size, pointerEvents: "none", ...style }}>
      <path d="M0 0 C-90 -20 -150 20 -156 70 C-90 80 -30 50 0 0Z" style={{ fill: "var(--leaf)" }} /><path d="M0 0 C90 30 120 90 110 150 C50 130 10 70 0 0Z" style={{ fill: "var(--forest)" }} />
      {["hibiscus", "flame", "hibiscus", "flame", "ember"].map((c, i) => <path key={i} d={petal} transform={`rotate(${i * 72})`} style={{ fill: `var(--${c})` }} />)}
      <circle r="26" style={{ fill: "var(--maroon)" }} /><circle r="10" style={{ fill: "var(--sun)" }} />
    </svg>
  );
}

export function Empty({ icon, title, children }: { icon: string; title: string; children?: React.ReactNode }) {
  return <div className="fpa-empty"><span className="fpa-empty__mark"><Icon name={icon} className="fpa-icon--xl" /></span><div className="fpa-empty__title">{title}</div>{children}</div>;
}

export const plural = (n: number, one: string, many = one + "s") => `${n.toLocaleString()} ${n === 1 ? one : many}`;
export const placeYear = (p: Pick<Photo, "place" | "takenYear">) => [p.place, p.takenYear].filter(Boolean).join(", ") || "Date unknown";
export const decadeOf = (year: number) => Math.floor(year / 10) * 10;

/** Photos per year as bars. Choosing a bar selects its decade; `onPick(undefined)` clears it. */
export function YearBars({ photos, decade, onPick }: { photos: Photo[]; decade?: number; onPick: (decade: number | undefined) => void }) {
  const years = photos.map((p) => p.takenYear).filter((y): y is number => !!y);
  if (years.length === 0) return <p style={{ margin: 0 }}>No photo has a year yet. Add the year on a photo&apos;s page and the timeline fills in.</p>;
  const from = decadeOf(Math.min(...years)), to = decadeOf(Math.max(...years)) + 9;
  const counts = new Map<number, number>(); for (const y of years) counts.set(y, (counts.get(y) ?? 0) + 1);
  const top = Math.max(...counts.values());
  const all = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const ticks = all.filter((y) => y % 10 === 0).filter((_, i, a) => a.length <= 8 || i % Math.ceil(a.length / 8) === 0);
  return (
    <div>
      <div className="fpa-years" role="group" aria-label="Photos per year. Choose a bar to select its decade.">
        {all.map((y) => { const n = counts.get(y) ?? 0; return (
          <button key={y} type="button" aria-pressed={decade !== undefined && decadeOf(y) === decade} aria-label={`${y}, ${plural(n, "photo")}`} title={`${y}: ${plural(n, "photo")}`}
            style={{ ["--h" as string]: n ? Math.max(14, Math.round((n / top) * 100)) + "%" : "4%", opacity: n ? 1 : 0.45 }} onClick={() => onPick(decade === decadeOf(y) ? undefined : decadeOf(y))} />
        ); })}
      </div>
      <div className="fpa-years__axis" aria-hidden="true">{ticks.map((y) => <span key={y}>{y}</span>)}<span>{to}</span></div>
    </div>
  );
}
