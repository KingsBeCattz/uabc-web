import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { issueRegistrationCode } from "@/lib/registration";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as { email?: unknown };
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Escribe un correo válido." }, { status: 400 });
  }
  if (db().prepare("SELECT 1 FROM users WHERE email = ?").get(email)) {
    return NextResponse.json({ error: "Ese correo ya tiene una cuenta. Inicia sesión." }, { status: 409 });
  }
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "La verificación por correo aún no está configurada." }, { status: 503 });
  }
  const code = issueRegistrationCode(email);
  return NextResponse.json({ devCode: code });
}
