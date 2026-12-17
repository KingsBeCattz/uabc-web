import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { readMedia } from "@/lib/platform";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const { id } = await context.params;
  const item = await db().prepare("SELECT owner_type, owner_id, filename, mime, data FROM media_attachments WHERE id = ?").get(id) as
    { owner_type: string; owner_id: string; filename: string; mime: string; data: Buffer | string } | undefined;
  if (!item) return new Response(null, { status: 404 });

  let accessible = false;
  if (item.owner_type === "post") accessible = Boolean(await db().prepare("SELECT 1 FROM feed_posts WHERE id = ?").get(item.owner_id));
  if (item.owner_type === "comment") accessible = Boolean(await db().prepare("SELECT 1 FROM feed_comments WHERE id = ?").get(item.owner_id));
  if (item.owner_type === "message") accessible = Boolean(await db().prepare("SELECT 1 FROM direct_messages WHERE id = ? AND (sender_id = ? OR recipient_id = ?)").get(item.owner_id, account.id, account.id));
  if (!accessible) return new Response(null, { status: 404 });

  const inline = item.mime.startsWith("image/");
  return new Response(await readMedia(item.data as Buffer), { headers: {
    "Content-Type": item.mime,
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(item.filename)}`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "sandbox",
  } });
}
