import { readMedia } from "@/lib/platform";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const account = await currentAccount();
  if (!account) return new Response(null, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const userId = new URL(request.url).searchParams.get("user") || account.id;
  const banner = await db().prepare("SELECT banner_data, banner_mime FROM users WHERE id = ?")
    .get(userId) as { banner_data: Buffer | null; banner_mime: string | null } | undefined;
  if (!banner?.banner_data || !banner.banner_mime) return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  return new Response(await readMedia(banner.banner_data), {
    headers: { "Content-Type": banner.banner_mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
