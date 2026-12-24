import { NextResponse } from "next/server";
import {
  adminClientIp,
  adminSessionCookie,
  adminSessionOptions,
  adminSetupPayload,
  adminHostGate,
  currentAdminSession,
  newAdminSession,
  recordAdminAttempt,
  removeAdminSession,
  tooManyAdminAttempts,
  verifyAdminCode,
} from "@/lib/admin-auth";
import { readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-body";

export const runtime = "nodejs";

export async function GET() {
  const blocked = await adminHostGate();
  if (blocked) return blocked;
  if (await currentAdminSession()) {
    return NextResponse.json({ authenticated: true, setup: false }, { headers: { "Cache-Control": "private, no-store" } });
  }
  const setup = await adminSetupPayload();
  return NextResponse.json({ authenticated: false, ...setup }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const blocked = await adminHostGate();
  if (blocked) return blocked;
  let body: { code?: unknown };
  try { body = await readBoundedJson(request, 4_096); }
  catch (error) {
    return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? error.message : "Datos inválidos." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 });
  }
  const code = typeof body.code === "string" ? body.code : "";
  const ip = adminClientIp(request);
  if (await tooManyAdminAttempts(ip)) {
    return NextResponse.json({ error: "Demasiados intentos. Espera un momento." }, { status: 429 });
  }
  await recordAdminAttempt(ip);
  if (!await verifyAdminCode(code)) {
    return NextResponse.json({ error: "Código incorrecto o vencido." }, { status: 401 });
  }
  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(adminSessionCookie, await newAdminSession(), adminSessionOptions);
  return response;
}

export async function DELETE() {
  const blocked = await adminHostGate();
  if (blocked) return blocked;
  const { cookies } = await import("next/headers");
  const token = (await cookies()).get(adminSessionCookie)?.value;
  if (token) await removeAdminSession(token);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(adminSessionCookie, "", { ...adminSessionOptions, maxAge: 0 });
  return response;
}
