import { readMedia } from "@/lib/platform";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string; position: string }> }) {
  const { id, position } = await context.params;
  if (!/^\d+$/.test(position)) return new Response(null, { status: 404 });
  const photo = await db().prepare("SELECT mime, data FROM marketplace_photos WHERE item_id = ? AND position = ?")
    .get(id, Number(position)) as { mime: string; data: Buffer } | undefined;
  if (!photo) return new Response(null, { status: 404 });
  return new Response(await readMedia(photo.data), { headers: { "Content-Type": photo.mime, "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" } });
}
