import { NextResponse } from "next/server";
import { newSession, sessionCookie, sessionOptions, verifyAccount } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: { email?: unknown; password?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Datos inválidos." }, { status: 400 }); }
  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password || email.length > 200 || password.length > 200) return NextResponse.json({ error: "Escribe tu correo y contraseña." }, { status: 400 });
  const account = await verifyAccount(email, password);
  if (!account) return NextResponse.json({ error: "Correo o contraseña incorrectos." }, { status: 401 });
  const response = NextResponse.json({ account: { id: account.id, name: account.name } });
  response.cookies.set(sessionCookie, await newSession(account.id), sessionOptions);
  return response;
}
