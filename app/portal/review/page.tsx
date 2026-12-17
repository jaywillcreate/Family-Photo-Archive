import { Suspense } from "react";
import LibraryView from "@/components/archive/LibraryView";

export const metadata = { title: "Review queue" };

export default function Page() { return <Suspense><LibraryView initialFilter="review" heading="Review queue" /></Suspense>; }
