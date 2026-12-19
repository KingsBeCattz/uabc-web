import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db, feedPostsPageFor, feedPostFor } from "@/lib/db";
import { MediaError, readSubmission, saveMedia } from "@/lib/media";
import { RequestBodyTooLargeError } from "@/lib/bounded-body";
import { XP } from "@/lib/levels";
import { awardAppXp } from "@/lib/levels-store";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const account = await currentAccount();
  if (!account) return new Response(null, { status: 401 });
  const before = new URL(request.url).searchParams.get("before");
  if (before && !/^[0-9a-f-]{36}$/i.test(before)) return NextResponse.json({ error: "Cursor inválido." }, { status: 400 });
  return NextResponse.json(await feedPostsPageFor(account.id, before ?? undefined), { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para publicar." }, { status: 401 });

  let submission;
  try { submission = await readSubmission(request, 1000); }
  catch (cause) { return NextResponse.json({ error: cause instanceof Error ? cause.message : "No pudimos leer la publicación." }, { status: cause instanceof RequestBodyTooLargeError ? 413 : 400 }); }
  const { body, media } = submission;
  if (body.length < 1 || body.length > 1000) {
    return NextResponse.json({ error: "Escribe una publicación de hasta 1000 caracteres." }, { status: 400 });
  }

  const id = randomUUID();
  await db().prepare("INSERT INTO feed_posts (id, user_id, body) VALUES (?, ?, ?)").run(id, account.id, body);
  try { await saveMedia("post", id, account.id, media); }
  catch (error) {
    await db().prepare("DELETE FROM feed_posts WHERE id = ? AND user_id = ?").run(id, account.id);
    if (error instanceof MediaError) return NextResponse.json({ error: error.message }, { status: 413 });
    throw error;
  }
  await awardAppXp(account.id, `post:${id}`, XP.post).catch((error) => console.error("Post XP award failed", error));
  const post = await feedPostFor(id, account.id);
  return NextResponse.json({ post }, { status: 201 });
}
