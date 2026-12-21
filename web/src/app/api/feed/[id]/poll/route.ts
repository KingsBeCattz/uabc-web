import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db, pollForPost } from "@/lib/db";
import { readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-body";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

function refuseCrossSite(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  return Boolean(site && site !== "same-origin" && site !== "none");
}

export async function POST(request: Request, context: Context) {
  if (refuseCrossSite(request)) return NextResponse.json({ error: "Solicitud no permitida." }, { status: 403 });
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para votar." }, { status: 401 });
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Publicación inválida." }, { status: 400 });

  let input: { optionId?: unknown } | null;
  try { input = await readBoundedJson(request, 1_024); }
  catch (error) {
    if (error instanceof RequestBodyTooLargeError) return NextResponse.json({ error: error.message }, { status: 413 });
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }
  const optionId = typeof input?.optionId === "string" ? input.optionId.trim() : "";
  if (!/^[0-9a-f-]{36}$/i.test(optionId)) return NextResponse.json({ error: "Opción inválida." }, { status: 400 });

  const option = await db().prepare("SELECT id, post_id FROM feed_poll_options WHERE id = ? AND post_id = ?")
    .get(optionId, id) as { id: string; post_id: string } | undefined;
  if (!option) return NextResponse.json({ error: "Esta encuesta no existe." }, { status: 404 });

  const existing = await db().prepare("SELECT option_id FROM feed_poll_votes WHERE post_id = ? AND user_id = ?")
    .get(id, account.id) as { option_id: string } | undefined;
  if (existing) {
    const poll = await pollForPost(id, account.id);
    return NextResponse.json({ poll, alreadyVoted: true });
  }

  try {
    await db().prepare("INSERT INTO feed_poll_votes (post_id, user_id, option_id) VALUES (?, ?, ?)").run(id, account.id, optionId);
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE")) {
      const poll = await pollForPost(id, account.id);
      return NextResponse.json({ poll, alreadyVoted: true });
    }
    throw error;
  }

  return NextResponse.json({ poll: await pollForPost(id, account.id) });
}
