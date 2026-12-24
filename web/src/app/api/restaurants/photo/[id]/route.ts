import { readMedia } from "@/lib/platform";
import { readPlaceFile, type PlaceImageKind } from "@/lib/admin-restaurants";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  const kind = new URL(request.url).searchParams.get("kind") === "logo" ? "logo" : "photo";
  const file = await readPlaceFile(id, kind as PlaceImageKind);
  if (!file) return new Response(null, { status: 404 });
  return new Response(await readMedia(file.data as Buffer), {
    headers: {
      "Content-Type": file.mime,
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
