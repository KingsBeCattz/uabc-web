import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { levelForUser } from "@/lib/levels-store";

export const runtime = "nodejs";

export async function GET() {
  const account = await currentAccount();
  if (!account) return new Response(null, { status: 401 });
  return NextResponse.json({ level: await levelForUser(account.id) }, { headers: { "Cache-Control": "private, no-store" } });
}
