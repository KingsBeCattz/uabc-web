import { NextResponse } from "next/server";
import { verifiedEmailCookie, verifyRegistrationCode } from "@/lib/registration";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as { email?: unknown; code?: unknown };
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const code = typeof body.code === "string" ? body.code : "";
  if (!/^[0-9]{6}$/.test(code) || !email) return NextResponse.json({ error: "Código inválido." }, { status: 400 });
  const token = await verifyRegistrationCode(email, code);
  if (!token) return NextResponse.json({ error: "El código es incorrecto o expiró." }, { status: 400 });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(verifiedEmailCookie, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/api/auth/register", maxAge: 20 * 60,
  });
  return response;
}
