import { NextResponse } from "next/server";
import { currentAccountWithRole, currentTokenHash, removeSession, Role, sessionCookie, validPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-body";
import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string; }>; };

export async function PATCH(request: Request, context: Context) {
  const account = await currentAccountWithRole();
  if (!account) return NextResponse.json({ error: "Inicia sesión para continuar." }, { status: 401 });

  const { id } = await context.params;
  const own = account.id === id;
  if (account.role === "user" && !own) return NextResponse.json({ error: "No puedes editar este perfil." }, { status: 403 });

  const id_credentials = await db().prepare(`SELECT role, password_hash, salt
    FROM users WHERE id = ?`).get(id) as { role: Role; password_hash: string; salt: string; } | undefined;
  if (!id_credentials) return NextResponse.json({ error: "Perfil no encontrado." }, { status: 404 });
  if (account.role === "mod" && !own && id_credentials.role !== "user") return NextResponse.json({ error: "No puedes editar un perfil igual o superior a ti." }, { status: 403 });

  let body: { password?: unknown; new_password?: unknown; close_sessions?: unknown; } | null;
  try { body = await readBoundedJson(request, 4_096); }
  catch (error) { return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? error.message : "Datos inválidos." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 }); }
  if (typeof body?.new_password !== "string") {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }
  if (!validPassword(body.new_password)) {
    return NextResponse.json({ error: "Escribe una contraseña de al menos 8 caracteres, máximo 200." }, { status: 400 });
  }

  if (own) {
    if (typeof body.password !== "string") {
      return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
    }
    const actual = scryptSync(body.password, id_credentials.salt, 64);
    const stored = Buffer.from(id_credentials.password_hash, "hex");
    if (actual.length !== stored.length || !timingSafeEqual(actual, stored)) {
      return NextResponse.json({ error: "Contraseña actual incorrecta." }, { status: 403 });
    }
    if (body.new_password === body.password) {
      return NextResponse.json({ error: "La nueva contraseña no puede ser igual a la actual." }, { status: 400 });
    }
  }

  const new_salt = randomBytes(16).toString("hex");
  const new_password = scryptSync(body.new_password, new_salt, 64).toString("hex");

  await db().prepare("UPDATE users SET password_hash = ?, salt = ? WHERE id = ?").run(new_password, new_salt, id);
  if (!own || body.close_sessions !== false) {
    const keep = own ? await currentTokenHash() : null;
    await db().prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?")
      .run(id, keep ?? "");
  }
  return NextResponse.json({ message: "Contraseña actualizada correctamente." });
}