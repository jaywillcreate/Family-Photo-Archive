import PortalShell from "@/components/PortalShell";
import { ArchiveGate } from "@/components/archive/ArchiveProvider";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <ArchiveGate>
      <PortalShell>{children}</PortalShell>
    </ArchiveGate>
  );
}
