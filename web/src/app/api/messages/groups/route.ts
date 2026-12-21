import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { createGroupChat, friendsForGroupPicker } from "@/lib/group-chats";
import { readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-body";

export const runtime = "nodejs";

export async function GET() {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const friends = await friendsForGroupPicker(account.id);
  return NextResponse.json({ friends }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  let input: { name?: unknown; memberIds?: unknown } | null;
  try { input = await readBoundedJson(request, 8_192); }
  catch (error) {
    return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? error.message : "No pudimos leer el grupo." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 });
  }
  const name = typeof input?.name === "string" ? input.name : "";
  const memberIds = Array.isArray(input?.memberIds) ? input.memberIds.filter((id): id is string => typeof id === "string") : [];
  try {
    const group = await createGroupChat(account.id, name, memberIds);
    if (!group) return NextResponse.json({ error: "No pudimos crear el grupo." }, { status: 500 });
    return NextResponse.json({ group }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "No pudimos crear el grupo." }, { status: 400 });
  }
}
