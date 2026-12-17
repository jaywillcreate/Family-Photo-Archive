import { ArchiveGate } from "@/components/archive/ArchiveProvider";
import PhotoView from "@/components/archive/PhotoView";

export const metadata = { title: "Photo" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ArchiveGate><PhotoView id={id} /></ArchiveGate>;
}
