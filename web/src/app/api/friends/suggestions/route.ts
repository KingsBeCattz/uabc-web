import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { listFriendSuggestions } from "@/lib/friends";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const exclude = params.getAll("exclude").flatMap((value) => value.split(",")).map((value) => value.trim()).filter(Boolean);
  const limit = Number(params.get("limit") ?? 5);
  const suggestions = await listFriendSuggestions(account.id, Number.isFinite(limit) ? limit : 5, exclude);
  return NextResponse.json({ suggestions }, { headers: { "Cache-Control": "private, no-store" } });
}
