import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { scryptSync, timingSafeEqual } from "crypto";
import { currentAccountWithRole, currentTokenHash, Role } from "@/lib/auth";
import { db } from "@/lib/db";
import { readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-body";
import { registrationEmailError } from "@/lib/registration-email";
import { consumeVerifiedEmail, verifiedEmailCookie } from "@/lib/registration";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string; }>; };

export async function PATCH(request: Request, context: Context) {
  const account = await currentAccountWithRole();
  if (!account) return NextResponse.json({ error: "Inicia sesión para continuar." }, { status: 401 });

  const { id } = await context.params;
  const own = account.id === id;
  if (account.role === "user" && !own) return NextResponse.json({ error: "No puedes editar este perfil." }, { status: 403 });

  const id_credentials = await db().prepare(`SELECT role, email, password_hash, salt
    FROM users WHERE id = ?`).get(id) as { role: Role; email: string; password_hash: string; salt: string; } | undefined;
  if (!id_credentials) return NextResponse.json({ error: "Perfil no encontrado." }, { status: 404 });
  if (account.role === "mod" && !own && id_credentials.role !== "user") return NextResponse.json({ error: "No puedes editar un perfil igual o superior a ti." }, { status: 403 });

  let body: { password?: unknown; new_email?: unknown; close_sessions?: unknown; } | null;
  try { body = await readBoundedJson(request, 4_096); }
  catch (error) { return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? error.message : "Datos inválidos." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 }); }
  if (typeof body?.new_email !== "string") {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  const newEmail = body.new_email.trim().toLowerCase();
  if (newEmail === id_credentials.email) {
    return NextResponse.json({ error: "El correo electrónico no puede ser igual al actual." }, { status: 400 });
  }
  const emailError = registrationEmailError(newEmail);
  if (emailError) return NextResponse.json({ error: emailError }, { status: 400 });

  if (own) {
    if (typeof body.password !== "string") {
      return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
    }
    const actual = scryptSync(body.password, id_credentials.salt, 64);
    const stored = Buffer.from(id_credentials.password_hash, "hex");
    if (actual.length !== stored.length || !timingSafeEqual(actual, stored)) {
      return NextResponse.json({ error: "La contraseña es incorrecta." }, { status: 403 });
    }

    const token = (await cookies()).get(verifiedEmailCookie)?.value;
    if (!token || !await consumeVerifiedEmail(newEmail, token)) {
      return NextResponse.json({ error: "Verifica tu nuevo correo antes de cambiarlo." }, { status: 403 });
    }
  }

  try {
    await db().prepare("UPDATE users SET email = ? WHERE id = ?").run(newEmail, id);
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE constraint")) {
      return NextResponse.json({ error: "Ese correo ya tiene una cuenta." }, { status: 409 });
    }
    return NextResponse.json({ error: "No pudimos actualizar el correo." }, { status: 500 });
  }

  if (!own || body.close_sessions !== false) {
    const keep = own ? await currentTokenHash() : null;
    await db().prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?")
      .run(id, keep ?? "");
  }

  const response = NextResponse.json({ message: "Correo electrónico actualizado correctamente." });
  if (own) response.cookies.set(verifiedEmailCookie, "", { path: "/api", maxAge: 0 });
  return response;
}