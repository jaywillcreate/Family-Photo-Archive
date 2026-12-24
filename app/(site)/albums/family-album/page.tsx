import { ArchiveGate } from "@/components/archive/ArchiveProvider";
import FamilyAlbumPage from "@/components/archive/FamilyAlbum";

export const metadata = { title: "Family Album" };

export default function Page() { return <ArchiveGate><FamilyAlbumPage /></ArchiveGate>; }
