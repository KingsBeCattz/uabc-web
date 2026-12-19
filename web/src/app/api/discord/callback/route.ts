import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { discordSecrets } from "@/lib/platform";
import { DISCORD_CLIENT_ID, discordRedirectUri } from "@/lib/discord-oauth";

export const runtime = "nodejs";

function finish(request: Request, result: string) {
  const response = NextResponse.redirect(new URL(`/dashboard?section=ajustes&discord=${result}`, request.url));
  response.cookies.set("discord_link_state", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/discord/callback", maxAge: 0 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function GET(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.redirect(new URL("/login?next=/dashboard", request.url));
  const url = new URL(request.url);
  const state = url.searchParams.get("state");
  const stored = (await cookies()).get("discord_link_state")?.value;
  const code = url.searchParams.get("code");
  if (!state || !stored || state !== stored || !code || code.length > 200) return finish(request, "invalid");
  const { clientSecret } = discordSecrets();
  if (!clientSecret) return finish(request, "unavailable");
  try {
    const tokenResponse = await fetch("https://discord.com/api/v10/oauth2/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: DISCORD_CLIENT_ID, client_secret: clientSecret, grant_type: "authorization_code", code, redirect_uri: discordRedirectUri(request) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!tokenResponse.ok) return finish(request, "invalid");
    const token = await tokenResponse.json() as { access_token?: string };
    if (!token.access_token) return finish(request, "invalid");
    const userResponse = await fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: `Bearer ${token.access_token}` }, signal: AbortSignal.timeout(10_000),
    });
    if (!userResponse.ok) return finish(request, "invalid");
    const user = await userResponse.json() as { id?: string; username?: string };
    if (!/^\d{17,20}$/.test(user.id ?? "") || !user.username) return finish(request, "invalid");
    const claimed = await db().prepare("SELECT user_id FROM discord_links WHERE discord_id = ?").get(user.id) as { user_id: string } | undefined;
    if (claimed && claimed.user_id !== account.id) return finish(request, "claimed");
    await db().prepare(`INSERT INTO discord_links (user_id, discord_id, discord_username) VALUES (?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET discord_id = excluded.discord_id, discord_username = excluded.discord_username, linked_at = CURRENT_TIMESTAMP`)
      .run(account.id, user.id, user.username.slice(0, 80));
    return finish(request, "connected");
  } catch (error) {
    console.error("Discord account linking failed", error);
    return finish(request, "failed");
  }
}
