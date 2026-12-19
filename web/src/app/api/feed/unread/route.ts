import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });

  const rawAfter = new URL(request.url).searchParams.get("after") ?? "0";
  if (!/^\d{1,15}$/.test(rawAfter)) return NextResponse.json({ error: "Cursor inválido." }, { status: 400 });
  const after = Number(rawAfter);
  if (!Number.isSafeInteger(after)) return NextResponse.json({ error: "Cursor inválido." }, { status: 400 });

  const latest = await db().prepare("SELECT COALESCE(MAX(rowid), 0) AS id FROM feed_posts").get() as { id: number };
  const unread = await db().prepare("SELECT COUNT(*) AS count FROM feed_posts WHERE rowid > ? AND user_id != ?").get(after, account.id) as { count: number };
  return NextResponse.json({ latest: latest.id, unread: unread.count }, { headers: { "Cache-Control": "private, no-store" } });
}
