import PortalShell from "@/components/PortalShell";
import { ArchiveProvider } from "@/components/archive/ArchiveProvider";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <ArchiveProvider>
      <PortalShell>{children}</PortalShell>
    </ArchiveProvider>
  );
}
