import { NextResponse } from "next/server";
import { currentAccountWithRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { batch } from "@/lib/platform";
import { canModerateMessages, isTechnicalStaff } from "@/lib/staff";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

function refuseCrossSite(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  return Boolean(site && site !== "same-origin" && site !== "none");
}

const commentTreeIds = `WITH RECURSIVE tree AS (
  SELECT id FROM feed_comments WHERE id = ?
  UNION ALL
  SELECT child.id FROM feed_comments AS child JOIN tree ON child.parent_id = tree.id
) SELECT id FROM tree`;

export async function DELETE(request: Request, context: Context) {
  if (refuseCrossSite(request)) return NextResponse.json({ error: "Solicitud no permitida." }, { status: 403 });
  const account = await currentAccountWithRole();
  if (!account) return NextResponse.json({ error: "Inicia sesión para eliminar el comentario." }, { status: 401 });
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Comentario inválido." }, { status: 400 });

  const existing = await db().prepare("SELECT id, user_id FROM feed_comments WHERE id = ?").get(id) as { id: string; user_id: string } | undefined;
  if (!existing) return NextResponse.json({ error: "Comentario no encontrado." }, { status: 404 });

  const moderator = canModerateMessages(account.role) || isTechnicalStaff(account.role);
  if (existing.user_id !== account.id && !moderator) {
    return NextResponse.json({ error: "Solo puedes eliminar tus comentarios." }, { status: 403 });
  }

  batch([
    [`DELETE FROM media_attachments WHERE owner_type = 'comment' AND owner_id IN (${commentTreeIds})`, id],
    [`DELETE FROM feed_comment_likes WHERE comment_id IN (${commentTreeIds})`, id],
    moderator && existing.user_id !== account.id
      ? ["DELETE FROM feed_comments WHERE id = ?", id]
      : ["DELETE FROM feed_comments WHERE id = ? AND user_id = ?", id, account.id],
  ]);

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}
