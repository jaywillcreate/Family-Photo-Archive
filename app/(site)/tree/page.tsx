import { ArchiveGate } from "@/components/archive/ArchiveProvider";
import TreeView from "@/components/archive/TreeView";

export const metadata = { title: "Family tree" };

export default function TreePage() {
  return <ArchiveGate><TreeView /></ArchiveGate>;
}
