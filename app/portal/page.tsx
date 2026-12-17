import Link from "next/link";
import Icon from "@/components/Icon";

export const metadata = { title: "Portal overview" };

export default function PortalOverviewPage() {
  return (
    <>
<section className={"fpa-pat fpa-pat--louvre fpa-pat--on-color"} style={{"position": "relative", "overflow": "hidden", "backgroundColor": "var(--sun)", "color": "var(--on-sun)", "display": "flex", "flexWrap": "wrap", "alignItems": "flex-end", "gap": "var(--space-6)", "paddingTop": "var(--space-6)", "paddingBottom": "var(--space-6)", "paddingLeft": "var(--gutter)", "paddingRight": "var(--gutter)"} as React.CSSProperties}><svg aria-hidden={"true"} className={"fpa-flower"} viewBox={"-160 -160 320 320"} style={{"position": "absolute", "width": "240px", "height": "240px", "right": "-110px", "top": "-130px", "transform": "rotate(25deg)"} as React.CSSProperties}><path d={"M0 0 C-90 -20 -150 20 -156 70 C-90 80 -30 50 0 0Z"} style={{"fill": "var(--leaf)"} as React.CSSProperties} /><path d={"M0 0 C90 30 120 90 110 150 C50 130 10 70 0 0Z"} style={{"fill": "var(--forest)"} as React.CSSProperties} /><path d={"M0 0 C-52 -44 -46 -128 0 -150 C46 -128 52 -44 0 0Z"} transform={"rotate(0)"} style={{"fill": "var(--hibiscus)"} as React.CSSProperties} /><path d={"M0 0 C-52 -44 -46 -128 0 -150 C46 -128 52 -44 0 0Z"} transform={"rotate(72)"} style={{"fill": "var(--flame)"} as React.CSSProperties} /><path d={"M0 0 C-52 -44 -46 -128 0 -150 C46 -128 52 -44 0 0Z"} transform={"rotate(144)"} style={{"fill": "var(--hibiscus)"} as React.CSSProperties} /><path d={"M0 0 C-52 -44 -46 -128 0 -150 C46 -128 52 -44 0 0Z"} transform={"rotate(216)"} style={{"fill": "var(--flame)"} as React.CSSProperties} /><path d={"M0 0 C-52 -44 -46 -128 0 -150 C46 -128 52 -44 0 0Z"} transform={"rotate(288)"} style={{"fill": "var(--ember)"} as React.CSSProperties} /><circle r={"26"} style={{"fill": "var(--maroon)"} as React.CSSProperties} /><circle r={"10"} style={{"fill": "var(--sun)"} as React.CSSProperties} /></svg><div style={{"flex": "999 1 420px", "minWidth": "0", "position": "relative"} as React.CSSProperties}><div className={"fpa-overline"} style={{"color": "var(--on-sun)"} as React.CSSProperties}>{"Wednesday 16 December"}</div>
<h1 className={"fpa-shout"} style={{"margin": "var(--space-2) 0 0", "fontSize": "clamp(40px, 6.2cqi, 84px)", "lineHeight": "0.92", "letterSpacing": "-0.04em"} as React.CSSProperties}>{"Good evening, Nalini"}</h1><div className={"fpa-row"} style={{"marginTop": "var(--space-5)"} as React.CSSProperties}><div className={"fpa-seg"} role={"group"} aria-label={"Period"}><button aria-pressed={"false"}>{"Week"}</button><button aria-pressed={"true"}>{"Month"}</button><button aria-pressed={"false"}>{"Year"}</button></div>
<Link className={"fpa-btn fpa-btn--ink"} href={"/portal/library"}><Icon name="upload" />{"Upload photos"}</Link></div>
</div>
<Link href={"/portal/library"} style={{"flex": "0 1 320px", "minWidth": "0", "position": "relative", "boxSizing": "border-box", "background": "var(--stage)", "color": "var(--on-stage)", "padding": "var(--space-4) var(--space-5)", "transform": "rotate(-2deg)", "boxShadow": "10px 10px 0 var(--hibiscus)", "textDecoration": "none", "display": "flex", "alignItems": "center", "gap": "var(--space-4)", "margin": "0 var(--space-3) var(--space-3) 0"} as React.CSSProperties}><span className={"fpa-shout"} style={{"fontSize": "68px", "lineHeight": "1", "letterSpacing": "-0.05em", "color": "var(--sun)"} as React.CSSProperties}>{"12"}</span><span style={{"fontWeight": "400"} as React.CSSProperties}><span className={"fpa-overline"} style={{"display": "block", "color": "var(--sun)"} as React.CSSProperties}>{"Review queue"}</span>{"scans are waiting for names and dates"}</span></Link></section>

<section style={{"display": "grid", "gridTemplateColumns": "repeat(auto-fit, minmax(150px, 1fr))", "gap": "var(--space-3)", "paddingTop": "var(--space-6)", "paddingLeft": "var(--gutter)", "paddingRight": "var(--gutter)"} as React.CSSProperties}><div style={{"paddingTop": "0"} as React.CSSProperties}><Link className={"fpa-stat"} href={"/portal/library"} data-tone={"stage"}><div className={"fpa-stat__label"}><Icon name="photo" />{"Photos"}</div>
<div><div className={"fpa-stat__value"}>{"2,481"}</div>
<div className={"fpa-stat__note"}>{"42 added this month"}</div>
</div>
</Link></div>
<div style={{"paddingTop": "var(--space-5)"} as React.CSSProperties}><Link className={"fpa-stat"} href={"/portal/review"} data-tone={"mint"}><div className={"fpa-stat__label"}><Icon name="scan" />{"To review"}</div>
<div><div className={"fpa-stat__value"}>{"12"}</div>
<div className={"fpa-stat__note"}>{"Scans without names"}</div>
</div>
</Link></div>
<div style={{"paddingTop": "0"} as React.CSSProperties}><Link className={"fpa-stat"} href={"/portal/members"} data-tone={"hibiscus"}><div className={"fpa-stat__label"}><Icon name="people" />{"Members"}</div>
<div><div className={"fpa-stat__value"}>{"23"}</div>
<div className={"fpa-stat__note"}>{"2 invitations waiting"}</div>
</div>
</Link></div>
<div style={{"paddingTop": "var(--space-5)"} as React.CSSProperties}><Link className={"fpa-stat"} href={"/slideshows/nanis-90-years"} data-tone={"ember"}><div className={"fpa-stat__label"}><Icon name="slideshow" />{"Slideshows"}</div>
<div><div className={"fpa-stat__value"}>{"9"}</div>
<div className={"fpa-stat__note"}>{"1 shared this week"}</div>
</div>
</Link></div>
<div style={{"paddingTop": "0"} as React.CSSProperties}><Link className={"fpa-stat"} href={"/portal/settings"} data-tone={"forest"}><div className={"fpa-stat__label"}><Icon name="storage" />{"Storage"}</div>
<div><div className={"fpa-stat__value"}>{"38%"}</div>
<div className={"fpa-stat__note"}>{"38.2 GB of 100 GB"}</div>
</div>
</Link></div>
</section>

<section style={{"display": "flex", "flexWrap": "wrap", "gap": "var(--space-5)", "alignItems": "stretch", "paddingTop": "var(--space-6)", "paddingBottom": "var(--space-7)", "paddingLeft": "var(--gutter)", "paddingRight": "var(--gutter)"} as React.CSSProperties}><div className={"fpa-fret"} style={{"flex": "999 1 440px", "minWidth": "0", "boxSizing": "border-box", "padding": "var(--space-6) var(--space-5) var(--space-5)", "background": "var(--surface-raised)", "border": "1px solid var(--line)", "display": "flex", "flexDirection": "column", "gap": "var(--space-3)"} as React.CSSProperties}><div className={"fpa-row"}><h2 className={"fpa-shout"} style={{"fontSize": "20px", "lineHeight": "24px", "margin": "0", "flex": "1"} as React.CSSProperties}>{"Review queue"}</h2><Link className={"fpa-btn fpa-btn--sm"} href={"/portal/library"}>{"Open all 12"}<Icon name="arrow-right" className="fpa-icon--sm" /></Link></div>
<ul className={"fpa-queue"}><li><div style={{"display": "flex", "filter": "grayscale(1)"} as React.CSSProperties}><div data-picture-slot={""} className={"fpa-ph pic-market"} data-tone={"stage"} style={{"width": "100%", "aspectRatio": "1 / 1", "fontSize": "13px"} as React.CSSProperties}>{"Scan"}</div>
</div>
<div style={{"minWidth": "0"} as React.CSSProperties}><div style={{"fontWeight": "600", "fontSize": "15px", "lineHeight": "22px"} as React.CSSProperties}>{"Scan 0147"}</div>
<div className={"fpa-muted"} style={{"fontSize": "13px", "lineHeight": "18px", "fontWeight": "400"} as React.CSSProperties}>{"Uploaded by Rajendra, 2 faces without names"}</div>
</div>
<button className={"fpa-btn fpa-btn--sm fpa-btn--ink"}><Icon name="face" className="fpa-icon--sm" />{"Name faces"}</button></li>
<li><div style={{"display": "flex", "filter": "grayscale(1)"} as React.CSSProperties}><div data-picture-slot={""} className={"fpa-ph pic-family"} data-tone={"stage"} style={{"width": "100%", "aspectRatio": "1 / 1", "fontSize": "13px"} as React.CSSProperties}>{"Scan"}</div>
</div>
<div style={{"minWidth": "0"} as React.CSSProperties}><div style={{"fontWeight": "600", "fontSize": "15px", "lineHeight": "22px"} as React.CSSProperties}>{"Scan 0148"}</div>
<div className={"fpa-muted"} style={{"fontSize": "13px", "lineHeight": "18px", "fontWeight": "400"} as React.CSSProperties}>{"Uploaded by Rajendra, no date"}</div>
</div>
<button className={"fpa-btn fpa-btn--sm"}><Icon name="calendar" className="fpa-icon--sm" />{"Add a date"}</button></li>
<li><div style={{"display": "flex", "filter": "grayscale(1)"} as React.CSSProperties}><div data-picture-slot={""} className={"fpa-ph pic-shore"} data-tone={"stage"} style={{"width": "100%", "aspectRatio": "1 / 1", "fontSize": "13px"} as React.CSSProperties}>{"Scan"}</div>
</div>
<div style={{"minWidth": "0"} as React.CSSProperties}><div style={{"fontWeight": "600", "fontSize": "15px", "lineHeight": "22px"} as React.CSSProperties}>{"wedding-reel.mov"}</div>
<div className={"fpa-muted"} style={{"fontSize": "13px", "lineHeight": "18px", "fontWeight": "400"} as React.CSSProperties}>{"Upload failed: too large (3.1 GB)"}</div>
</div>
<span className={"fpa-badge fpa-badge--pepper"}><Icon name="alert" className="fpa-icon--sm" />{"Failed"}</span></li>
<li><div style={{"display": "flex", "filter": "grayscale(1)"} as React.CSSProperties}><div data-picture-slot={""} className={"fpa-ph pic-boat"} data-tone={"stage"} style={{"width": "100%", "aspectRatio": "1 / 1", "fontSize": "13px"} as React.CSSProperties}>{"Scan"}</div>
</div>
<div style={{"minWidth": "0"} as React.CSSProperties}><div style={{"fontWeight": "600", "fontSize": "15px", "lineHeight": "22px"} as React.CSSProperties}>{"Possible duplicate"}</div>
<div className={"fpa-muted"} style={{"fontSize": "13px", "lineHeight": "18px", "fontWeight": "400"} as React.CSSProperties}>{"Nani on the stelling appears twice"}</div>
</div>
<button className={"fpa-btn fpa-btn--sm"}>{"Compare"}</button></li>
</ul>
<div className={"fpa-pat fpa-pat--lily fpa-pat--on-color"} style={{"marginTop": "auto", "backgroundColor": "var(--mint)", "color": "var(--on-mint)", "padding": "var(--space-4)", "display": "flex", "flexWrap": "wrap", "alignItems": "center", "gap": "var(--space-3)"} as React.CSSProperties}><span className={"fpa-avatar"} data-tone={"sun"}>{"DR"}</span><div style={{"flex": "1 1 200px", "minWidth": "0"} as React.CSSProperties}><b style={{"fontWeight": "600", "display": "block"} as React.CSSProperties}>{"Devika asked to become an Editor"}</b>{"She wants to fix dates in the Georgetown albums."}</div>
<Link className={"fpa-btn fpa-btn--sm fpa-btn--ink"} href={"/portal/members"}>{"Review"}</Link></div>
</div>
<div data-theme={"dark"} className={"fpa-pat fpa-pat--weave fpa-pat--on-dark"} style={{"flex": "1 1 340px", "minWidth": "0", "boxSizing": "border-box", "padding": "var(--space-5)", "backgroundColor": "var(--stage)", "color": "var(--on-stage)", "display": "flex", "flexDirection": "column", "gap": "var(--space-2)"} as React.CSSProperties}><div className={"fpa-row"}><h2 className={"fpa-shout"} style={{"fontSize": "20px", "lineHeight": "24px", "margin": "0", "flex": "1", "color": "var(--sun)"} as React.CSSProperties}>{"Activity"}</h2><button className={"fpa-btn fpa-btn--sm"}><Icon name="filter" className="fpa-icon--sm" />{"Everyone"}</button></div>
<ul className={"fpa-feed"}><li><span className={"fpa-avatar"}>{"RP"}</span><div><b>{"Rajendra Persaud"}</b>{" added 14 photos to "}<b>{"Berbice, before we left"}</b><div className={"fpa-feed__thumbs"}><div style={{"display": "flex", "width": "48px"} as React.CSSProperties}><div data-picture-slot={""} className={"fpa-ph pic-falls"} data-tone={"stage"} style={{"width": "100%", "aspectRatio": "1 / 1", "fontSize": "13px"} as React.CSSProperties}></div>
</div>
<div style={{"display": "flex", "width": "48px"} as React.CSSProperties}><div data-picture-slot={""} className={"fpa-ph pic-house"} data-tone={"stage"} style={{"width": "100%", "aspectRatio": "1 / 1", "fontSize": "13px"} as React.CSSProperties}></div>
</div>
<div style={{"display": "flex", "width": "48px"} as React.CSSProperties}><div data-picture-slot={""} className={"fpa-ph pic-portrait"} data-tone={"stage"} style={{"width": "100%", "aspectRatio": "1 / 1", "fontSize": "13px"} as React.CSSProperties}></div>
</div>
<div style={{"display": "flex", "width": "48px"} as React.CSSProperties}><div data-picture-slot={""} className={"fpa-ph pic-boat"} data-tone={"stage"} style={{"width": "100%", "aspectRatio": "1 / 1", "fontSize": "13px"} as React.CSSProperties}></div>
</div>
</div>
</div>
<time>{"2 hours ago"}</time></li>
<li><span className={"fpa-avatar"} data-tone={"sun"}>{"DR"}</span><div><b>{"Devika Ramnarine"}</b>{" named "}<b>{"Hari Persaud"}</b>{" in 3 photos"}</div>
<time>{"Yesterday"}</time></li>
<li><span className={"fpa-avatar"} data-tone={"ember"}>{"IK"}</span><div><b>{"Imran Khan"}</b>{" shared the slideshow "}<b>{"Nani's 90 years"}</b>{" with 6 guests"}</div>
<time>{"Monday"}</time></li>
<li><span className={"fpa-avatar"} data-tone={"hibiscus"}>{"NK"}</span><div><b>{"You"}</b>{" changed Asha Singh from Contributor to Viewer"}</div>
<time>{"12 December"}</time></li>
</ul>
</div>
</section>

<section className={"fpa-pat fpa-pat--lily fpa-pat--on-color"} style={{"marginTop": "auto", "backgroundColor": "var(--mint)", "color": "var(--on-mint)", "display": "flex", "flexWrap": "wrap", "alignItems": "center", "gap": "var(--space-6)", "paddingTop": "var(--space-6)", "paddingBottom": "var(--space-7)", "paddingLeft": "var(--gutter)", "paddingRight": "var(--gutter)"} as React.CSSProperties}><div style={{"flex": "1 1 380px", "minWidth": "0"} as React.CSSProperties}><div className={"fpa-overline"} style={{"color": "var(--on-mint)"} as React.CSSProperties}>{"The archive through time"}</div>
<div className={"fpa-shout"} style={{"fontSize": "clamp(44px, 6cqi, 82px)", "lineHeight": "0.88", "letterSpacing": "-0.05em"} as React.CSSProperties}>{"68 years"}</div>
<p style={{"margin": "var(--space-3) 0 0", "maxWidth": "320px", "fontWeight": "400"} as React.CSSProperties}>{"2,481 photos from 1956 to 2024. The busiest year is 2006, with 188."}</p></div>
<div style={{"flex": "999 1 420px", "minWidth": "0", "boxSizing": "border-box", "padding": "var(--space-5)", "background": "var(--surface-raised)", "color": "var(--ink)", "transform": "rotate(-1deg)", "boxShadow": "12px 12px 0 var(--stage)", "display": "flex", "flexDirection": "column", "gap": "var(--space-4)"} as React.CSSProperties}><div className={"fpa-row"}><button className={"fpa-chip"} aria-pressed={"true"}>{"All years"}<Icon name="close" className="fpa-icon--sm" /></button><button className={"fpa-chip"} aria-pressed={"false"}><Icon name="scan" className="fpa-icon--sm" />{"Scans"}</button><button className={"fpa-chip"} aria-pressed={"false"}><Icon name="calendar" className="fpa-icon--sm" />{"Undated"}</button></div>
<div><div className={"fpa-years"} role={"group"} aria-label={"Photos per year"}><button aria-pressed={"true"} aria-label={"1956"} style={{"--h": "18%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1958"} style={{"--h": "22%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1960"} style={{"--h": "30%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1962"} style={{"--h": "42%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1964"} style={{"--h": "55%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1966"} style={{"--h": "48%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1968"} style={{"--h": "62%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1970"} style={{"--h": "80%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1972"} style={{"--h": "70%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1974"} style={{"--h": "52%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1976"} style={{"--h": "40%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1978"} style={{"--h": "34%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1980"} style={{"--h": "28%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1982"} style={{"--h": "36%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1984"} style={{"--h": "44%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1986"} style={{"--h": "58%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1988"} style={{"--h": "66%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1990"} style={{"--h": "90%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1992"} style={{"--h": "76%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1994"} style={{"--h": "60%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1996"} style={{"--h": "48%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"1998"} style={{"--h": "52%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"2000"} style={{"--h": "64%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"2002"} style={{"--h": "72%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"2004"} style={{"--h": "84%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"2006"} style={{"--h": "95%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"2008"} style={{"--h": "78%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"2010"} style={{"--h": "66%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"2012"} style={{"--h": "58%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"2014"} style={{"--h": "70%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"2016"} style={{"--h": "62%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"2018"} style={{"--h": "74%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"2020"} style={{"--h": "88%"} as React.CSSProperties}></button><button aria-pressed={"true"} aria-label={"2022"} style={{"--h": "92%"} as React.CSSProperties}></button></div>
<div className={"fpa-years__axis"}><span>{"1956"}</span><span>{"1970"}</span><span>{"1984"}</span><span>{"1998"}</span><span>{"2012"}</span><span>{"2024"}</span></div>
</div>
</div>
</section>

    </>
  );
}
