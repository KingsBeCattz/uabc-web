import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-body";
import {
  createFriendRequest,
  listFriendRequests,
  listFriends,
  listOutgoingFriendRequests,
} from "@/lib/friends";

export const runtime = "nodejs";

function errorStatus(error: unknown) {
  if (error && typeof error === "object" && "status" in error && typeof (error as { status: unknown }).status === "number") {
    return (error as { status: number }).status;
  }
  return 500;
}

export async function GET() {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const [friends, incoming, outgoing] = await Promise.all([
    listFriends(account.id),
    listFriendRequests(account.id),
    listOutgoingFriendRequests(account.id),
  ]);
  return NextResponse.json({ friends, incoming, outgoing }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  let input: { userId?: unknown } | null;
  try { input = await readBoundedJson(request, 4_096); }
  catch (error) {
    return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? error.message : "Datos inválidos." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 });
  }
  const userId = typeof input?.userId === "string" ? input.userId : "";
  if (!userId) return NextResponse.json({ error: "Indica el usuario." }, { status: 400 });
  try {
    const friendship = await createFriendRequest(account.id, userId);
    return NextResponse.json({ friendship }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "No se pudo enviar la solicitud." }, { status: errorStatus(error) });
  }
}
