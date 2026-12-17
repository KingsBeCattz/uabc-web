import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db, feedPostsFor, feedPostFor } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const account = await currentAccount();
  if (!account) return new Response(null, { status: 401 });
  return NextResponse.json(await feedPostsFor(account.id), { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para publicar." }, { status: 401 });

  let input: unknown;
  try { input = await request.json(); }
  catch { return NextResponse.json({ error: "No pudimos leer la publicación." }, { status: 400 }); }

  const body = input && typeof input === "object" && "body" in input && typeof input.body === "string" ? input.body.trim() : "";
  if (body.length < 1 || body.length > 1000) {
    return NextResponse.json({ error: "Escribe una publicación de hasta 1000 caracteres." }, { status: 400 });
  }

  const id = randomUUID();
  await db().prepare("INSERT INTO feed_posts (id, user_id, body) VALUES (?, ?, ?)").run(id, account.id, body);
  const post = await feedPostFor(id, account.id);
  return NextResponse.json({ post }, { status: 201 });
}
