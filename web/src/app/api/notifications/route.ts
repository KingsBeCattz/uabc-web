import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { personalNotificationsFor } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  return NextResponse.json({ notifications: await personalNotificationsFor(account.id) }, { headers: { "Cache-Control": "private, no-store" } });
}
