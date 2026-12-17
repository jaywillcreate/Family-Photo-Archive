import { ArchiveGate } from "@/components/archive/ArchiveProvider";
import AlbumsView from "@/components/archive/AlbumsView";

export const metadata = { title: "Albums" };

export default function Page() { return <ArchiveGate><AlbumsView /></ArchiveGate>; }
