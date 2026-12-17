import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para reportar." }, { status: 401 });
  const { id } = await context.params;
  const post = await db().prepare("SELECT 1 FROM feed_posts WHERE id = ?").get(id);
  if (!post) return NextResponse.json({ error: "Publicación no encontrada." }, { status: 404 });
  await db().prepare("INSERT OR IGNORE INTO feed_reports (post_id, user_id) VALUES (?, ?)").run(id, account.id);
  return NextResponse.json({ ok: true });
}
