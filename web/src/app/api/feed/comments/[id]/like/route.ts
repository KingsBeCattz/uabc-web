import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const { id } = await context.params;
  const comment = await db().prepare("SELECT 1 FROM feed_comments WHERE id = ?").get(id);
  if (!comment) return NextResponse.json({ error: "Respuesta no encontrada." }, { status: 404 });
  const existing = await db().prepare("SELECT 1 FROM feed_comment_likes WHERE comment_id = ? AND user_id = ?").get(id, account.id);
  if (existing) await db().prepare("DELETE FROM feed_comment_likes WHERE comment_id = ? AND user_id = ?").run(id, account.id);
  else await db().prepare("INSERT INTO feed_comment_likes (comment_id, user_id) VALUES (?, ?)").run(id, account.id);
  const count = await db().prepare("SELECT COUNT(*) AS likes FROM feed_comment_likes WHERE comment_id = ?").get(id) as { likes: number };
  return NextResponse.json({ liked: !existing, likes: count.likes });
}
