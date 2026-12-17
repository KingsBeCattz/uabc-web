import { NextResponse } from "next/server";
import { localAdminAccount, newSession, sessionCookie, sessionOptions } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  const localHost = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
  if (process.env.NODE_ENV !== "development" || process.env.RUTA_ENABLE_DEV_ADMIN !== "1" || !localHost || origin !== url.origin) {
    return NextResponse.json({ error: "Acceso local no disponible." }, { status: 403 });
  }
  const account = await localAdminAccount();
  const response = NextResponse.json({ account: { id: account.id, name: account.name } });
  response.cookies.set(sessionCookie, await newSession(account.id), sessionOptions);
  return response;
}
