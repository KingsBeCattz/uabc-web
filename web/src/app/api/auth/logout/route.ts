import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { removeSession, sessionCookie } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (token) await removeSession(token);
  const response = NextResponse.redirect(new URL("/", request.url), 303);
  response.cookies.delete(sessionCookie);
  return response;
}
