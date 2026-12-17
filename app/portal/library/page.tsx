import { Suspense } from "react";
import LibraryView from "@/components/archive/LibraryView";

export const metadata = { title: "Portal library" };

// LibraryView reads the search from the address (?q=), which needs a Suspense boundary on a prerendered page.
export default function Page() { return <Suspense><LibraryView /></Suspense>; }
