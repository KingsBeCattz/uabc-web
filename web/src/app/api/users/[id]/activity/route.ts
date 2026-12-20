import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db, feedMediaByAuthor, feedPostsByAuthor, feedRepliesByAuthor, profileStatsFor } from "@/lib/db";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const { id } = await context.params;
  const user = await db().prepare("SELECT id FROM users WHERE id = ?").get(id);
  if (!user) return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });

  const tab = new URL(request.url).searchParams.get("tab") ?? "posts";
  if (tab === "stats") {
    const stats = await profileStatsFor(id);
    return NextResponse.json({ stats }, { headers: { "Cache-Control": "private, no-store" } });
  }
  if (tab === "replies") {
    const replies = await feedRepliesByAuthor(id, account.id);
    return NextResponse.json({ replies }, { headers: { "Cache-Control": "private, no-store" } });
  }
  if (tab === "media") {
    const media = await feedMediaByAuthor(id);
    return NextResponse.json({ media }, { headers: { "Cache-Control": "private, no-store" } });
  }

  const posts = await feedPostsByAuthor(id, account.id);
  return NextResponse.json({ posts }, { headers: { "Cache-Control": "private, no-store" } });
}
