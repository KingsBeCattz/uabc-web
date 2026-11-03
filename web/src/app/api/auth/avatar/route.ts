import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const account = await currentAccount();
  if (!account) return new Response(null, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const avatar = db().prepare("SELECT avatar_data, avatar_mime FROM users WHERE id = ?")
    .get(account.id) as { avatar_data: Buffer | null; avatar_mime: string | null } | undefined;
  if (!avatar?.avatar_data || !avatar.avatar_mime) return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  return new Response(new Uint8Array(avatar.avatar_data), {
    headers: { "Content-Type": avatar.avatar_mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
