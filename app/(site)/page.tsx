import { ArchiveGate } from "@/components/archive/ArchiveProvider";
import HomeView from "@/components/archive/HomeView";

export default function HomePage() {
  return <ArchiveGate><HomeView /></ArchiveGate>;
}
