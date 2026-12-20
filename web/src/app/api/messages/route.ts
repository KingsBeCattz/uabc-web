import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db, mediaJsonSelect } from "@/lib/db";
import { MediaError, readFormSubmission, saveMedia } from "@/lib/media";
import { readBoundedFormData, readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-body";

export const runtime = "nodejs";

let readAtReady: Promise<void> | undefined;

async function ensureMessageReadAt() {
  if (!readAtReady) {
    readAtReady = (async () => {
      const columns = await db().prepare("PRAGMA table_info(direct_messages)").all() as { name: string }[];
      if (columns.some((column) => column.name === "read_at")) return;
      try {
        await db().prepare("ALTER TABLE direct_messages ADD COLUMN read_at TEXT").run();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (!/duplicate column/i.test(message)) throw error;
      }
      await db().prepare("CREATE INDEX IF NOT EXISTS direct_messages_unread ON direct_messages(recipient_id, read_at, created_at DESC)").run();
    })().catch((error) => {
      readAtReady = undefined;
      throw error;
    });
  }
  await readAtReady;
}

export async function GET(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const peer = new URL(request.url).searchParams.get("peer");
  if (peer) {
    const user = await db().prepare("SELECT id, CASE WHEN avatar_data IS NOT NULL THEN id END AS avatar_id, last_active_at, COALESCE(NULLIF(trim(COALESCE(first_name, '') || ' ' || COALESCE(last_name, '')), ''), name) AS name FROM users WHERE id = ?").get(peer);
    if (!user) return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
    await ensureMessageReadAt();
    await db().prepare("UPDATE direct_messages SET read_at = CURRENT_TIMESTAMP WHERE recipient_id = ? AND sender_id = ? AND read_at IS NULL").run(account.id, peer);
    const messages = await db().prepare(`SELECT id, sender_id, recipient_id, body, item_id, created_at, read_at,
      ${mediaJsonSelect("message", "direct_messages.id")} FROM direct_messages
      WHERE (sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?)
      ORDER BY created_at ASC, rowid ASC LIMIT 200`).all(account.id, peer, peer, account.id);
    return NextResponse.json({ user, messages }, { headers: { "Cache-Control": "private, no-store" } });
  }
  const threads = await db().prepare(`SELECT users.id, CASE WHEN users.avatar_data IS NOT NULL THEN users.id END AS avatar_id, users.last_active_at, COALESCE(NULLIF(trim(COALESCE(users.first_name, '') || ' ' || COALESCE(users.last_name, '')), ''), users.name) AS name,
    messages.id AS message_id, messages.body, messages.sender_id, messages.created_at,
    ${mediaJsonSelect("message", "messages.id")} FROM users JOIN direct_messages AS messages
    ON users.id = CASE WHEN messages.sender_id = ? THEN messages.recipient_id ELSE messages.sender_id END
    WHERE (messages.sender_id = ? OR messages.recipient_id = ?)
    AND messages.rowid = (SELECT MAX(latest.rowid) FROM direct_messages AS latest
      WHERE (latest.sender_id = ? AND latest.recipient_id = users.id)
         OR (latest.recipient_id = ? AND latest.sender_id = users.id))
    ORDER BY messages.created_at DESC, messages.rowid DESC LIMIT 50`).all(account.id, account.id, account.id, account.id, account.id);
  return NextResponse.json({ threads }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  let recipient = "";
  let body = "";
  let itemId: string | null = null;
  let media: Awaited<ReturnType<typeof readFormSubmission>>["media"] = [];
  if ((request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    let form: FormData | null = null;
    try { form = await readBoundedFormData(request, 31_000_000); }
    catch (error) { return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? error.message : "No pudimos leer el mensaje." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 }); }
    if (!form) return NextResponse.json({ error: "No pudimos leer el mensaje." }, { status: 400 });
    recipient = String(form.get("recipient") ?? "");
    itemId = typeof form.get("itemId") === "string" ? String(form.get("itemId")) : null;
    try { ({ body, media } = await readFormSubmission(form, 2000)); }
    catch (cause) { return NextResponse.json({ error: cause instanceof MediaError ? cause.message : "No pudimos leer el mensaje." }, { status: 400 }); }
  } else {
    let input: { recipient?: unknown; body?: unknown; itemId?: unknown } | null;
    try { input = await readBoundedJson(request, 4_096); }
    catch (error) { return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? error.message : "No pudimos leer el mensaje." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 }); }
    recipient = typeof input?.recipient === "string" ? input.recipient : "";
    body = typeof input?.body === "string" ? input.body.trim() : "";
    itemId = typeof input?.itemId === "string" ? input.itemId : null;
  }
  if (!recipient || recipient === account.id || !body || body.length > 2000)
    return NextResponse.json({ error: "Escribe un mensaje válido." }, { status: 400 });
  if (!await db().prepare("SELECT id FROM users WHERE id = ?").get(recipient))
    return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
  if (itemId && !await db().prepare("SELECT id FROM marketplace_items WHERE id = ? AND user_id = ?").get(itemId, recipient))
    return NextResponse.json({ error: "Artículo no encontrado." }, { status: 404 });
  const id = randomUUID();
  await db().prepare("INSERT INTO direct_messages (id, sender_id, recipient_id, body, item_id) VALUES (?, ?, ?, ?, ?)")
    .run(id, account.id, recipient, body, itemId);
  try { await saveMedia("message", id, account.id, media); }
  catch (error) {
    await db().prepare("DELETE FROM direct_messages WHERE id = ? AND sender_id = ?").run(id, account.id);
    if (error instanceof MediaError) return NextResponse.json({ error: error.message }, { status: 413 });
    throw error;
  }
  return NextResponse.json({ id }, { status: 201 });
}
