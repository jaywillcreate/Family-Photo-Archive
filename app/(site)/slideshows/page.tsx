import { Suspense } from "react";
import { ArchiveGate } from "@/components/archive/ArchiveProvider";
import SlideshowView from "@/components/archive/SlideshowView";

export const metadata = { title: "Slideshows" };

// SlideshowView reads which album to play from the address (?album=), which needs a Suspense boundary.
export default function Page() { return <ArchiveGate><Suspense><SlideshowView /></Suspense></ArchiveGate>; }
