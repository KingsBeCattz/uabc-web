import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { feedPostFor } from "@/lib/db";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para ver la publicación." }, { status: 401 });
  const { id } = await context.params;
  const post = await feedPostFor(id, account.id);
  if (!post) return NextResponse.json({ error: "Publicación no encontrada." }, { status: 404 });
  return NextResponse.json({ post }, { headers: { "Cache-Control": "private, no-store" } });
}
