import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { name?: unknown; campus?: unknown };
  const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
  const campus = typeof body.campus === "string" ? body.campus : "";
  if (name.length < 2 || name.length > 80 || !["Tijuana", "Mexicali", "Ensenada"].includes(campus)) {
    return NextResponse.json({ error: "Escribe tu nombre y selecciona tu campus." }, { status: 400 });
  }
  db().prepare("UPDATE users SET name = ?, campus = ? WHERE id = ?").run(name, campus, account.id);
  return NextResponse.json({ ok: true });
}
