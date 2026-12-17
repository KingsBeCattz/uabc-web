import { canSendCode, deliverCode } from "@/lib/platform";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { issueRegistrationCode } from "@/lib/registration";
import { readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-body";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: { email?: unknown };
  try { body = await readBoundedJson(request, 4_096); }
  catch (error) { return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? error.message : "Datos inválidos." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 }); }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Escribe un correo válido." }, { status: 400 });
  }
  if (!await canSendCode(request, email)) {
    return NextResponse.json({ error: "Espera un minuto antes de volver a intentarlo." }, { status: 429 });
  }
  if (await db().prepare("SELECT 1 FROM users WHERE email = ?").get(email)) {
    return NextResponse.json({ error: "Ese correo ya tiene una cuenta. Inicia sesión." }, { status: 409 });
  }
  const code = await issueRegistrationCode(email);
  try {
    return NextResponse.json(await deliverCode(email, code));
  } catch {
    return NextResponse.json({ error: "No se pudo enviar el correo." }, { status: 503 });
  }
}
