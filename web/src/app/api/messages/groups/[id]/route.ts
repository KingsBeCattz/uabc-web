import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-body";
import {
  addGroupMembers,
  groupInfoFor,
  leaveGroupChat,
  listGroupMembers,
  removeGroupMember,
  renameGroupChat,
} from "@/lib/group-chats";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

function errorStatus(error: unknown) {
  if (error && typeof error === "object" && "status" in error && typeof (error as { status: unknown }).status === "number") {
    return (error as { status: number }).status;
  }
  return 400;
}

export async function GET(_request: Request, context: RouteContext) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const { id } = await context.params;
  const group = await groupInfoFor(id, account.id);
  if (!group) return NextResponse.json({ error: "Grupo no encontrado." }, { status: 404 });
  const members = await listGroupMembers(id, account.id);
  return NextResponse.json({ group, members: members ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: Request, context: RouteContext) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const { id } = await context.params;
  let input: { name?: unknown; addMemberIds?: unknown; removeMemberId?: unknown } | null;
  try { input = await readBoundedJson(request, 8_192); }
  catch (error) {
    return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? error.message : "No pudimos leer el grupo." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 });
  }
  try {
    let group = await groupInfoFor(id, account.id);
    if (!group) return NextResponse.json({ error: "Grupo no encontrado." }, { status: 404 });
    if (typeof input?.name === "string") group = await renameGroupChat(id, account.id, input.name) ?? group;
    if (Array.isArray(input?.addMemberIds)) {
      const memberIds = input.addMemberIds.filter((value): value is string => typeof value === "string");
      if (memberIds.length) group = await addGroupMembers(id, account.id, memberIds) ?? group;
    }
    if (typeof input?.removeMemberId === "string" && input.removeMemberId) {
      group = await removeGroupMember(id, account.id, input.removeMemberId) ?? group;
    }
    const members = await listGroupMembers(id, account.id);
    return NextResponse.json({ group, members: members ?? [] });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "No pudimos actualizar el grupo." }, { status: errorStatus(error) });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const { id } = await context.params;
  try {
    const result = await leaveGroupChat(id, account.id);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "No pudimos salir del grupo." }, { status: errorStatus(error) });
  }
}
