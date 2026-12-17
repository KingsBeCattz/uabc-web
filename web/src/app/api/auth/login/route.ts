import { NextResponse } from "next/server";
import { newSession, sessionCookie, sessionOptions, verifyAccount } from "@/lib/auth";
import { canAttemptLogin } from "@/lib/platform";
import { readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-body";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: { email?: unknown; password?: unknown };
  try { body = await readBoundedJson(request, 4_096); }
  catch (error) { return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? error.message : "Datos inválidos." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 }); }
  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password || email.length > 200 || password.length > 200) return NextResponse.json({ error: "Escribe tu correo y contraseña." }, { status: 400 });
  if (!await canAttemptLogin(request, email.trim().toLowerCase())) return NextResponse.json({ error: "Demasiados intentos. Intenta de nuevo en un minuto." }, { status: 429 });
  const account = await verifyAccount(email, password);
  if (!account) return NextResponse.json({ error: "Correo o contraseña incorrectos." }, { status: 401 });
  const response = NextResponse.json({ account: { id: account.id, name: account.name } });
  response.cookies.set(sessionCookie, await newSession(account.id), sessionOptions);
  return response;
}
