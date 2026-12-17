import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const input = await request.json().catch(() => null) as { allowPostLikes?: unknown; allowPostComments?: unknown } | null;
  if (typeof input?.allowPostLikes !== "boolean" || typeof input?.allowPostComments !== "boolean") return NextResponse.json({ error: "Preferencias inválidas." }, { status: 400 });
  await db().prepare("UPDATE users SET allow_post_likes = ?, allow_post_comments = ? WHERE id = ?").run(input.allowPostLikes ? 1 : 0, input.allowPostComments ? 1 : 0, account.id);
  return NextResponse.json({ allowPostLikes: input.allowPostLikes, allowPostComments: input.allowPostComments });
}
