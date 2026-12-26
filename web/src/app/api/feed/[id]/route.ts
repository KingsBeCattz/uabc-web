import { NextResponse } from "next/server";
import { currentAccountWithRole } from "@/lib/auth";
import { db, feedPostFor } from "@/lib/db";
import { batch } from "@/lib/platform";
import { canModerateMessages, isTechnicalStaff, staffPinUntil } from "@/lib/staff";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export const id_regexp = /^(?:schedule-)?[0-9a-f-]{36}$/i;

function refuseCrossSite(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  return Boolean(site && site !== "same-origin" && site !== "none");
}

export async function GET(_request: Request, context: Context) {
  const account = await currentAccountWithRole();
  if (!account) return NextResponse.json({ error: "Inicia sesión para ver la publicación." }, { status: 401 });
  const { id } = await context.params;
  const post = await feedPostFor(id, account.id);
  if (!post) return NextResponse.json({ error: "Publicación no encontrada." }, { status: 404 });
  return NextResponse.json({ post }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: Request, context: Context) {
  if (refuseCrossSite(request)) return NextResponse.json({ error: "Solicitud no permitida." }, { status: 403 });
  const account = await currentAccountWithRole();
  if (!account) return NextResponse.json({ error: "Inicia sesión para gestionar la publicación." }, { status: 401 });
  const { id } = await context.params;
  if (!id_regexp.test(id)) return NextResponse.json({ error: "Publicación inválida." }, { status: 400 });

  const body = await request.json().catch(() => null) as { pinned?: boolean; staffPinned?: boolean } | null;
  const existing = await db().prepare("SELECT id, user_id FROM feed_posts WHERE id = ?").get(id) as { id: string; user_id: string } | undefined;
  if (!existing) return NextResponse.json({ error: "Publicación no encontrada." }, { status: 404 });

  if (typeof body?.staffPinned === "boolean") {
    if (!isTechnicalStaff(account.role)) return NextResponse.json({ error: "Solo el staff técnico puede fijar en el feed." }, { status: 403 });
    if (body.staffPinned) {
      batch([
        ["UPDATE feed_posts SET staff_pinned_at = NULL, staff_pinned_by = NULL, staff_pinned_until = NULL WHERE staff_pinned_until IS NOT NULL"],
        ["UPDATE feed_posts SET staff_pinned_at = ?, staff_pinned_by = ?, staff_pinned_until = ? WHERE id = ?", new Date().toISOString(), account.id, staffPinUntil(), id],
      ]);
    } else {
      await db().prepare("UPDATE feed_posts SET staff_pinned_at = NULL, staff_pinned_by = NULL, staff_pinned_until = NULL WHERE id = ?").run(id);
    }
  } else if (typeof body?.pinned === "boolean") {
    if (existing.user_id !== account.id) return NextResponse.json({ error: "Solo puedes fijar tus publicaciones." }, { status: 403 });
    if (body.pinned) {
      batch([
        ["UPDATE feed_posts SET pinned_at = NULL WHERE user_id = ? AND pinned_at IS NOT NULL", account.id],
        ["UPDATE feed_posts SET pinned_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?", id, account.id],
      ]);
    } else {
      await db().prepare("UPDATE feed_posts SET pinned_at = NULL WHERE id = ? AND user_id = ?").run(id, account.id);
    }
  } else {
    return NextResponse.json({ error: "Indica si quieres fijar o desfijar." }, { status: 400 });
  }

  const post = await feedPostFor(id, account.id);
  return NextResponse.json({ post }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function DELETE(request: Request, context: Context) {
  if (refuseCrossSite(request)) return NextResponse.json({ error: "Solicitud no permitida." }, { status: 403 });
  const account = await currentAccountWithRole();
  if (!account) return NextResponse.json({ error: "Inicia sesión para eliminar la publicación." }, { status: 401 });
  const { id } = await context.params;
  if (!id_regexp.test(id)) return NextResponse.json({ error: "Publicación inválida." }, { status: 400 });

  const existing = await db().prepare("SELECT id, user_id FROM feed_posts WHERE id = ?").get(id) as { id: string; user_id: string } | undefined;
  if (!existing) return NextResponse.json({ error: "Publicación no encontrada." }, { status: 404 });
  const staff = isTechnicalStaff(account.role);
  const moderator = canModerateMessages(account.role);
  if (existing.user_id !== account.id && !staff && !moderator) {
    return NextResponse.json({ error: "Solo puedes eliminar tus publicaciones." }, { status: 403 });
  }

  await batch([
    ["DELETE FROM media_attachments WHERE owner_type = 'comment' AND owner_id IN (SELECT id FROM feed_comments WHERE post_id = ?)", id],
    ["DELETE FROM media_attachments WHERE owner_type = 'post' AND owner_id = ?", id],
    (staff || moderator) && existing.user_id !== account.id
      ? ["DELETE FROM feed_posts WHERE id = ?", id]
      : ["DELETE FROM feed_posts WHERE id = ? AND user_id = ?", id, account.id],
  ]);

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}
