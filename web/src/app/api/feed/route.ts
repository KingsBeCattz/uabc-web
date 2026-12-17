import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db, feedPostsFor, feedPostFor } from "@/lib/db";
import { MediaError, readSubmission, saveMedia } from "@/lib/media";

export const runtime = "nodejs";

export async function GET() {
  const account = await currentAccount();
  if (!account) return new Response(null, { status: 401 });
  return NextResponse.json(await feedPostsFor(account.id), { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para publicar." }, { status: 401 });

  let submission;
  try { submission = await readSubmission(request, 1000); }
  catch (cause) { return NextResponse.json({ error: cause instanceof MediaError ? cause.message : "No pudimos leer la publicación." }, { status: 400 }); }
  const { body, media } = submission;
  if (body.length < 1 || body.length > 1000) {
    return NextResponse.json({ error: "Escribe una publicación de hasta 1000 caracteres." }, { status: 400 });
  }

  const id = randomUUID();
  await db().prepare("INSERT INTO feed_posts (id, user_id, body) VALUES (?, ?, ?)").run(id, account.id, body);
  await saveMedia("post", id, media);
  const post = await feedPostFor(id, account.id);
  return NextResponse.json({ post }, { status: 201 });
}
