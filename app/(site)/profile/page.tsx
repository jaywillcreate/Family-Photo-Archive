import { ArchiveGate } from "@/components/archive/ArchiveProvider";
import ProfileView from "@/components/archive/ProfileView";

export const metadata = { title: "Your profile" };

export default function ProfilePage() {
  return <ArchiveGate><ProfileView /></ArchiveGate>;
}
