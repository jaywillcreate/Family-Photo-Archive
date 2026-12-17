import LibraryView from "@/components/archive/LibraryView";

export const metadata = { title: "Review queue" };

export default function Page() { return <LibraryView initialFilter="review" heading="Review queue" />; }
