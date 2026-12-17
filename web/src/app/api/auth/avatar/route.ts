import { readMedia } from "@/lib/platform";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const account = await currentAccount();
  if (!account) return new Response(null, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const avatar = await db().prepare("SELECT avatar_data, avatar_mime FROM users WHERE id = ?")
    .get(new URL(request.url).searchParams.get("user") || account.id) as { avatar_data: Buffer | null; avatar_mime: string | null } | undefined;
  if (!avatar?.avatar_data || !avatar.avatar_mime) return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  return new Response(await readMedia(avatar.avatar_data), {
    headers: { "Content-Type": avatar.avatar_mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
