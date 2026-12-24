import { DriveError, listFolder } from "@/lib/drive/server";

export const dynamic = "force-dynamic";

/** The pictures in the family's Google Drive folder. `?fresh=1` skips the ten-minute memory. */
export async function GET(request: Request) {
  try {
    const listing = await listFolder(new URL(request.url).searchParams.get("fresh") === "1");
    return Response.json(listing, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" } });
  } catch (e) {
    const status = e instanceof DriveError ? e.status : 502;
    return Response.json({ error: e instanceof DriveError ? e.message : "The Drive folder could not be read." }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
