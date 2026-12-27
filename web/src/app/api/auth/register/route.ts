import { NextResponse } from "next/server";
import { newSession, registerAccount, sessionCookie, sessionOptions, validPassword } from "@/lib/auth";
import { cookies } from "next/headers";
import { consumeVerifiedEmail, verifiedEmailCookie } from "@/lib/registration";
import { readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-body";
import { registrationEmailError } from "@/lib/registration-email";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: { email?: unknown; password?: unknown; };
  try { body = await readBoundedJson(request, 4_096); }
  catch (error) { return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? error.message : "Datos inválidos." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 }); }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const emailError = registrationEmailError(email);
  if (emailError) {
    return NextResponse.json({ error: emailError }, { status: 400 });
  }
  if (!validPassword(password)) {
    return NextResponse.json({ error: "Escribe una contraseña de al menos 8 caracteres, máximo 200." }, { status: 400 });
  }
  const token = (await cookies()).get(verifiedEmailCookie)?.value;
  if (!token || !await consumeVerifiedEmail(email, token)) {
    return NextResponse.json({ error: "Verifica tu correo antes de registrarte." }, { status: 403 });
  }
  try {
    const account = await registerAccount("", email, password);
    const response = NextResponse.json({ account: { id: account.id, name: account.name } });
    response.cookies.set(sessionCookie, await newSession(account.id), sessionOptions);
    response.cookies.set(verifiedEmailCookie, "", { path: "/api/auth/register", maxAge: 0 });
    return response;
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE constraint")) {
      return NextResponse.json({ error: "Ese correo ya tiene una cuenta. Inicia sesión." }, { status: 409 });
    }
    return NextResponse.json({ error: "No pudimos crear la cuenta." }, { status: 500 });
  }
}
