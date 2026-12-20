import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { deleteWallPost } from "@/lib/friends";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

function errorStatus(error: unknown) {
  if (error && typeof error === "object" && "status" in error && typeof (error as { status: unknown }).status === "number") {
    return (error as { status: number }).status;
  }
  return 500;
}

export async function DELETE(_request: Request, context: Context) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const { id } = await context.params;
  try {
    await deleteWallPost(id, account.id);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "No se pudo eliminar." }, { status: errorStatus(error) });
  }
}
