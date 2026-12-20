import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { listFriendSuggestions } from "@/lib/friends";

export const runtime = "nodejs";

export async function GET() {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const suggestions = await listFriendSuggestions(account.id);
  return NextResponse.json({ suggestions }, { headers: { "Cache-Control": "private, no-store" } });
}
