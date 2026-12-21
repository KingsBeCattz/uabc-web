import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { readBoundedFormData, RequestBodyTooLargeError } from "@/lib/bounded-body";
import { clearGroupAvatar, groupAvatarFor, setGroupAvatar } from "@/lib/group-chats";
import { readMedia } from "@/lib/platform";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

function errorStatus(error: unknown) {
  if (error && typeof error === "object" && "status" in error && typeof (error as { status: unknown }).status === "number") {
    return (error as { status: number }).status;
  }
  return 400;
}

export async function GET(_request: Request, context: RouteContext) {
  const account = await currentAccount();
  if (!account) return new Response(null, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const { id } = await context.params;
  const avatar = await groupAvatarFor(id, account.id);
  if (!avatar?.avatar_data || !avatar.avatar_mime) return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  return new Response(await readMedia(avatar.avatar_data), {
    headers: { "Content-Type": avatar.avatar_mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export async function POST(request: Request, context: RouteContext) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const { id } = await context.params;
  try {
    const form = await readBoundedFormData(request, 6_000_000);
    if (!form) return NextResponse.json({ error: "No pudimos leer la foto." }, { status: 400 });
    const clear = String(form.get("clear") ?? "") === "1";
    if (clear) {
      const group = await clearGroupAvatar(id, account.id);
      return NextResponse.json({ group });
    }
    const file = form.get("avatar");
    if (!(file instanceof File)) return NextResponse.json({ error: "Elige una foto para el grupo." }, { status: 400 });
    const data = Buffer.from(await file.arrayBuffer());
    const group = await setGroupAvatar(id, account.id, data, file.type);
    return NextResponse.json({ group });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof RequestBodyTooLargeError ? error.message : error instanceof Error ? error.message : "No pudimos actualizar la foto.",
    }, { status: error instanceof RequestBodyTooLargeError ? 413 : errorStatus(error) });
  }
}
