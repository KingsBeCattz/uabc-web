import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-body";
import { db } from "@/lib/db";
import {
  createWallPost,
  friendshipBetween,
  listFriends,
  listWallPosts,
} from "@/lib/friends";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

function errorStatus(error: unknown) {
  if (error && typeof error === "object" && "status" in error && typeof (error as { status: unknown }).status === "number") {
    return (error as { status: number }).status;
  }
  return 500;
}

export async function GET(_request: Request, context: Context) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const { id } = await context.params;
  const wallUser = await db().prepare("SELECT id FROM users WHERE id = ?").get(id);
  if (!wallUser) return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });

  const friendship = id === account.id ? null : await friendshipBetween(account.id, id) ?? null;
  const canPost = id === account.id || friendship?.status === "accepted";
  const [posts, friends] = await Promise.all([
    listWallPosts(id, account.id),
    listFriends(id),
  ]);
  return NextResponse.json({
    posts,
    canPost,
    friendship,
    friends,
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request, context: Context) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const { id } = await context.params;
  let input: { body?: unknown } | null;
  try { input = await readBoundedJson(request, 8_192); }
  catch (error) {
    return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? error.message : "Datos inválidos." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 });
  }
  const body = typeof input?.body === "string" ? input.body : "";
  try {
    const post = await createWallPost(id, account.id, body);
    return NextResponse.json({ post }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "No se pudo publicar." }, { status: errorStatus(error) });
  }
}
