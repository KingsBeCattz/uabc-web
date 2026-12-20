import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db, feedPostFor } from "@/lib/db";
import { batch } from "@/lib/platform";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

function refuseCrossSite(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  return Boolean(site && site !== "same-origin" && site !== "none");
}

export async function GET(_request: Request, context: Context) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para ver la publicación." }, { status: 401 });
  const { id } = await context.params;
  const post = await feedPostFor(id, account.id);
  if (!post) return NextResponse.json({ error: "Publicación no encontrada." }, { status: 404 });
  return NextResponse.json({ post }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: Request, context: Context) {
  if (refuseCrossSite(request)) return NextResponse.json({ error: "Solicitud no permitida." }, { status: 403 });
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para gestionar la publicación." }, { status: 401 });
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Publicación inválida." }, { status: 400 });

  const body = await request.json().catch(() => null) as { pinned?: boolean } | null;
  if (typeof body?.pinned !== "boolean") return NextResponse.json({ error: "Indica si quieres fijar o desfijar." }, { status: 400 });

  const existing = await db().prepare("SELECT id, user_id FROM feed_posts WHERE id = ?").get(id) as { id: string; user_id: string } | undefined;
  if (!existing) return NextResponse.json({ error: "Publicación no encontrada." }, { status: 404 });
  if (existing.user_id !== account.id) return NextResponse.json({ error: "Solo puedes fijar tus publicaciones." }, { status: 403 });

  if (body.pinned) {
    batch([
      ["UPDATE feed_posts SET pinned_at = NULL WHERE user_id = ? AND pinned_at IS NOT NULL", account.id],
      ["UPDATE feed_posts SET pinned_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?", id, account.id],
    ]);
  } else {
    await db().prepare("UPDATE feed_posts SET pinned_at = NULL WHERE id = ? AND user_id = ?").run(id, account.id);
  }

  const post = await feedPostFor(id, account.id);
  return NextResponse.json({ post }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function DELETE(request: Request, context: Context) {
  if (refuseCrossSite(request)) return NextResponse.json({ error: "Solicitud no permitida." }, { status: 403 });
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para eliminar la publicación." }, { status: 401 });
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Publicación inválida." }, { status: 400 });

  const existing = await db().prepare("SELECT id, user_id FROM feed_posts WHERE id = ?").get(id) as { id: string; user_id: string } | undefined;
  if (!existing) return NextResponse.json({ error: "Publicación no encontrada." }, { status: 404 });
  if (existing.user_id !== account.id) return NextResponse.json({ error: "Solo puedes eliminar tus publicaciones." }, { status: 403 });

  batch([
    ["DELETE FROM media_attachments WHERE owner_type = 'comment' AND owner_id IN (SELECT id FROM feed_comments WHERE post_id = ?)", id],
    ["DELETE FROM media_attachments WHERE owner_type = 'post' AND owner_id = ?", id],
    ["DELETE FROM feed_posts WHERE id = ? AND user_id = ?", id, account.id],
  ]);

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}
