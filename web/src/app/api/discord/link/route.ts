import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function DELETE() {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  await db().prepare("DELETE FROM discord_links WHERE user_id = ?").run(account.id);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
