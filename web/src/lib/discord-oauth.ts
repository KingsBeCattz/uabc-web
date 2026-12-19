export const DISCORD_CLIENT_ID = "1558272726177947679";

export function discordRedirectUri(request: Request) {
  return process.env.NODE_ENV === "production"
    ? "https://uabc.app/api/discord/callback"
    : `${new URL(request.url).origin}/api/discord/callback`;
}

export function discordAuthorizeUrl(state: string, redirectUri: string) {
  const url = new URL("https://discord.com/oauth2/authorize");
  url.search = new URLSearchParams({ client_id: DISCORD_CLIENT_ID, response_type: "code", scope: "identify", redirect_uri: redirectUri, state }).toString();
  return url;
}
