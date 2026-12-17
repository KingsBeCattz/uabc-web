import { batch } from "@/lib/platform";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para interactuar." }, { status: 401 });
  const { id } = await context.params;
  const post = await db().prepare("SELECT feed_posts.base_views, users.allow_post_likes FROM feed_posts JOIN users ON users.id = feed_posts.user_id WHERE feed_posts.id = ?").get(id) as { base_views: number; allow_post_likes: number } | undefined;
  if (!post) return NextResponse.json({ error: "Publicación no encontrada." }, { status: 404 });
  let input: unknown;
  try { input = await request.json(); }
  catch { return NextResponse.json({ error: "Datos inválidos." }, { status: 400 }); }
  const kind = input && typeof input === "object" && "kind" in input ? input.kind : null;
  if (kind === "view") {
    await db().prepare("INSERT OR IGNORE INTO feed_views (post_id, user_id) VALUES (?, ?)").run(id, account.id);
    const viewed = await db().prepare("SELECT COUNT(*) AS total FROM feed_views WHERE post_id = ?").get(id) as { total: number };
    return NextResponse.json({ views: post.base_views + viewed.total });
  }
  if (kind === "like") {
    if (!post.allow_post_likes) return NextResponse.json({ error: "Esta publicación no acepta me gusta." }, { status: 403 });
    await batch([
      ["DELETE FROM feed_likes WHERE post_id = ? AND user_id = ?", id, account.id],
      ["INSERT INTO feed_likes (post_id, user_id, created_at) SELECT ?, ?, CURRENT_TIMESTAMP WHERE changes() = 0", id, account.id],
    ]);
    const count = await db().prepare("SELECT COUNT(*) AS likes, COUNT(CASE WHEN user_id = ? THEN 1 END) AS liked FROM feed_likes WHERE post_id = ?")
      .get(account.id, id) as { likes: number; liked: number };
    return NextResponse.json({ likes: count.likes, liked: Boolean(count.liked) });
  }
  return NextResponse.json({ error: "Interacción inválida." }, { status: 400 });
}
