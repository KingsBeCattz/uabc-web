import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para interactuar." }, { status: 401 });
  const { id } = await context.params;
  const post = db().prepare("SELECT base_views FROM feed_posts WHERE id = ?").get(id) as { base_views: number } | undefined;
  if (!post) return NextResponse.json({ error: "Publicación no encontrada." }, { status: 404 });
  let input: unknown;
  try { input = await request.json(); }
  catch { return NextResponse.json({ error: "Datos inválidos." }, { status: 400 }); }
  const kind = input && typeof input === "object" && "kind" in input ? input.kind : null;
  if (kind === "view") {
    db().prepare("INSERT OR IGNORE INTO feed_views (post_id, user_id) VALUES (?, ?)").run(id, account.id);
    const viewed = db().prepare("SELECT COUNT(*) AS total FROM feed_views WHERE post_id = ?").get(id) as { total: number };
    return NextResponse.json({ views: post.base_views + viewed.total });
  }
  if (kind === "like") {
    const toggle = db().transaction(() => {
      const existing = db().prepare("SELECT 1 FROM feed_likes WHERE post_id = ? AND user_id = ?").get(id, account.id);
      if (existing) db().prepare("DELETE FROM feed_likes WHERE post_id = ? AND user_id = ?").run(id, account.id);
      else db().prepare("INSERT INTO feed_likes (post_id, user_id) VALUES (?, ?)").run(id, account.id);
      const count = db().prepare("SELECT COUNT(*) AS total FROM feed_likes WHERE post_id = ?").get(id) as { total: number };
      return { liked: !existing, likes: count.total };
    });
    return NextResponse.json(toggle());
  }
  return NextResponse.json({ error: "Interacción inválida." }, { status: 400 });
}
