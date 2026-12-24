import { DriveError, WIDTHS, fetchImage, googleThumb } from "@/lib/drive/server";

export const dynamic = "force-dynamic";

/** One picture from the family folder, resized by Google and cached at the edge for a day. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const asked = Number(new URL(request.url).searchParams.get("w") ?? 640);
  const width = WIDTHS.find((w) => w >= asked) ?? WIDTHS[WIDTHS.length - 1];
  if (!/^[\w-]{10,200}$/.test(id)) return new Response("Not found", { status: 404 });
  try {
    const upstream = await fetchImage(id, width);
    return new Response(upstream.body, { headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "image/jpeg",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch (e) {
    // The server could not get it (usually Google limiting the server's address): let the visitor's own browser ask Google.
    if (!(e instanceof DriveError) || e.status !== 404)
      return new Response(null, { status: 302, headers: { Location: googleThumb(id, width), "Cache-Control": "public, max-age=300", "Referrer-Policy": "no-referrer" } });
    return new Response(e instanceof DriveError ? e.message : "The picture could not be loaded.", { status: e instanceof DriveError ? e.status : 502, headers: { "Cache-Control": "no-store" } });
  }
}
