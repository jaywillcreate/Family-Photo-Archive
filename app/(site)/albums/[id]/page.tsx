import { ArchiveGate } from "@/components/archive/ArchiveProvider";
import AlbumView from "@/components/archive/AlbumView";

export const metadata = { title: "Album" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ArchiveGate><AlbumView id={id} /></ArchiveGate>;
}
