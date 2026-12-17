import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function POST() {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  await db().prepare("UPDATE users SET last_active_at = CURRENT_TIMESTAMP WHERE id = ?").run(account.id);
  return new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
}
