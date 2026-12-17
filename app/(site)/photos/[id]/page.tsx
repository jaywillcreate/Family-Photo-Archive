import PhotoView from "@/components/archive/PhotoView";
import { ArchiveProvider } from "@/components/archive/ArchiveProvider";

export const metadata = { title: "Photo" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <ArchiveProvider>
      <PhotoView id={(await params).id} />
    </ArchiveProvider>
  );
}
