import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-body";
import { db } from "@/lib/db";
import { respondFriendRequest, type FriendshipRow } from "@/lib/friends";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

function errorStatus(error: unknown) {
  if (error && typeof error === "object" && "status" in error && typeof (error as { status: unknown }).status === "number") {
    return (error as { status: number }).status;
  }
  return 500;
}

export async function PATCH(request: Request, context: Context) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const { id } = await context.params;
  let input: { action?: unknown } | null;
  try { input = await readBoundedJson(request, 4_096); }
  catch (error) {
    return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? error.message : "Datos inválidos." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 });
  }
  const action = typeof input?.action === "string" ? input.action : "";
  if (!["accept", "decline", "cancel", "unfriend"].includes(action)) {
    return NextResponse.json({ error: "Acción inválida." }, { status: 400 });
  }
  const current = await db().prepare(`SELECT id, requester_id, addressee_id, status, created_at, responded_at
    FROM friendships WHERE id = ?`).get(id) as FriendshipRow | undefined;
  if (!current) return NextResponse.json({ error: "Solicitud no encontrada." }, { status: 404 });
  if (current.requester_id !== account.id && current.addressee_id !== account.id) {
    return NextResponse.json({ error: "No puedes modificar esta solicitud." }, { status: 403 });
  }
  if (action === "accept" || action === "decline" || action === "cancel") {
    if (current.status !== "pending") {
      return NextResponse.json({ error: "La solicitud ya no está pendiente." }, { status: 409 });
    }
    if (action === "decline" && current.addressee_id !== account.id) {
      return NextResponse.json({ error: "Solo quien recibe la solicitud puede rechazarla." }, { status: 403 });
    }
  }
  if (action === "unfriend" && current.status !== "accepted") {
    return NextResponse.json({ error: "No hay amistad activa para eliminar." }, { status: 409 });
  }
  try {
    const friendship = await respondFriendRequest(id, account.id, action === "accept");
    return NextResponse.json({ friendship, action }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "No se pudo actualizar la solicitud." }, { status: errorStatus(error) });
  }
}
