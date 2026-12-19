import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { discordSecrets } from "@/lib/platform";
import { discordAuthorizeUrl, discordRedirectUri } from "@/lib/discord-oauth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.redirect(new URL("/login?next=/dashboard", request.url));
  if (!discordSecrets().clientSecret) return NextResponse.redirect(new URL("/dashboard?section=ajustes&discord=unavailable", request.url));
  const state = randomBytes(24).toString("base64url");
  const response = NextResponse.redirect(discordAuthorizeUrl(state, discordRedirectUri(request)));
  response.cookies.set("discord_link_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/discord/callback", maxAge: 600 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
