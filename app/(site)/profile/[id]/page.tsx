import { ArchiveGate } from "@/components/archive/ArchiveProvider";
import ProfileView from "@/components/archive/ProfileView";

export const metadata = { title: "Profile" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ArchiveGate><ProfileView id={id} /></ArchiveGate>;
}
