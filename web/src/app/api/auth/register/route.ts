import { NextResponse } from "next/server";
import { newSession, registerAccount, sessionCookie, sessionOptions } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: { name?: unknown; email?: unknown; password?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Datos inválidos." }, { status: 400 }); }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (name.length < 2 || name.length > 80 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200 || password.length < 8 || password.length > 200) {
    return NextResponse.json({ error: "Escribe tu nombre, un correo válido y una contraseña de al menos 8 caracteres." }, { status: 400 });
  }
  try {
    const account = registerAccount(name, email, password);
    const response = NextResponse.json({ account: { id: account.id, name: account.name } });
    response.cookies.set(sessionCookie, newSession(account.id), sessionOptions);
    return response;
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE constraint")) {
      return NextResponse.json({ error: "Ese correo ya tiene una cuenta. Inicia sesión." }, { status: 409 });
    }
    return NextResponse.json({ error: "No pudimos crear la cuenta." }, { status: 500 });
  }
}
