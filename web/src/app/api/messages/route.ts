import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentAccountWithRole } from "@/lib/auth";
import { db, mediaJsonSelect } from "@/lib/db";
import { MediaError, readFormSubmission, saveMedia } from "@/lib/media";
import { readBoundedFormData, readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-body";
import { batch } from "@/lib/platform";
import { canManageTickets } from "@/lib/staff";
import { canAccessTicket, ensureTicketOpenerMessage, parseTicketPeer, supportTicketById, ticketPeerId, ticketPeerPrefix } from "@/lib/support-tickets";
import { parseGroupPeer, groupPeerId } from "@/lib/group-peer";
import { groupInfoFor, groupMessagesFor, groupThreadsForUser, postGroupMessage } from "@/lib/group-chats";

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

type ThreadRow = {
  id: string;
  name: string;
  avatar_id: string | null;
  last_active_at: string | null;
  sender_id: string;
  message_id: string;
  body: string;
  created_at: string;
  kind: "dm" | "ticket" | "group";
  sender_name?: string | null;
  ticket_number?: number;
  ticket_status?: "open" | "closed";
  media_json?: string;
};

async function ensureMissingTicketOpeners() {
  await db().prepare(`INSERT INTO support_ticket_messages (id, ticket_id, sender_id, body, created_at)
    SELECT support_tickets.id || ':opener', support_tickets.id, support_tickets.user_id, support_tickets.body, support_tickets.created_at
    FROM support_tickets
    WHERE NOT EXISTS (
      SELECT 1 FROM support_ticket_messages WHERE support_ticket_messages.ticket_id = support_tickets.id
    )`).run();
}

async function ticketThreadsFor(accountId: string, staff: boolean): Promise<ThreadRow[]> {
  await ensureMissingTicketOpeners();
  return await db().prepare(`SELECT ? || support_tickets.id AS id,
    'Ticket #' || support_tickets.ticket_number AS name,
    CASE WHEN users.avatar_data IS NOT NULL THEN users.id END AS avatar_id,
    users.last_active_at,
    messages.sender_id,
    messages.id AS message_id,
    messages.body,
    messages.created_at,
    'ticket' AS kind,
    support_tickets.ticket_number,
    support_tickets.status AS ticket_status
    FROM support_tickets
    JOIN users ON users.id = support_tickets.user_id
    JOIN support_ticket_messages AS messages ON messages.ticket_id = support_tickets.id
    WHERE (? = 1 OR support_tickets.user_id = ?)
      AND messages.id = (
        SELECT latest.id FROM support_ticket_messages AS latest
        WHERE latest.ticket_id = support_tickets.id
        ORDER BY latest.created_at DESC, latest.id DESC
        LIMIT 1
      )
    ORDER BY messages.created_at DESC, messages.id DESC
    LIMIT 50`).all(ticketPeerPrefix, staff ? 1 : 0, accountId) as ThreadRow[];
}

export async function GET(request: Request) {
  const account = await currentAccountWithRole();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const peer = new URL(request.url).searchParams.get("peer");
  const ticketId = parseTicketPeer(peer);

  const groupId = parseGroupPeer(peer);
  if (groupId) {
    const group = await groupInfoFor(groupId, account.id);
    if (!group) return NextResponse.json({ error: "Grupo no encontrado." }, { status: 404 });
    const messages = await groupMessagesFor(groupId, account.id);
    return NextResponse.json({
      group,
      user: {
        id: group.peer,
        name: group.name,
        avatar_id: group.has_avatar ? group.id : null,
        last_active_at: null,
      },
      messages: messages ?? [],
    }, { headers: { "Cache-Control": "private, no-store" } });
  }

  if (ticketId) {
    const ticket = await supportTicketById(ticketId);
    if (!ticket || !canAccessTicket(ticket, account.id, account.role)) {
      return NextResponse.json({ error: "Ticket no encontrado." }, { status: 404 });
    }
    await ensureTicketOpenerMessage(ticket);
    const latest = await db().prepare("SELECT id FROM support_ticket_messages WHERE ticket_id = ? ORDER BY created_at DESC, id DESC LIMIT 1")
      .get(ticketId) as { id: string } | undefined;
    if (latest) {
      await batch([
        ["INSERT INTO support_ticket_reads (ticket_id, user_id, last_read_message_id) VALUES (?, ?, ?) ON CONFLICT(ticket_id, user_id) DO UPDATE SET last_read_message_id = excluded.last_read_message_id", ticketId, account.id, latest.id],
      ]);
    }
    const messages = await db().prepare(`SELECT support_ticket_messages.id, support_ticket_messages.sender_id, support_ticket_messages.body,
      support_ticket_messages.created_at, NULL AS read_at, '[]' AS media_json,
      COALESCE(NULLIF(trim(COALESCE(users.first_name, '') || ' ' || COALESCE(users.last_name, '')), ''), users.name) AS sender_name,
      CASE WHEN users.avatar_data IS NOT NULL THEN users.id END AS sender_avatar_id,
      users.favorite_color AS sender_favorite_color
      FROM support_ticket_messages
      JOIN users ON users.id = support_ticket_messages.sender_id
      WHERE support_ticket_messages.ticket_id = ?
      ORDER BY support_ticket_messages.created_at ASC, support_ticket_messages.id ASC
      LIMIT 200`).all(ticketId);
    return NextResponse.json({
      ticket: {
        id: ticket.id,
        peer: ticketPeerId(ticket.id),
        ticket_number: ticket.ticket_number,
        subject: ticket.subject,
        status: ticket.status,
        requester: ticket.requester,
        requester_handle: ticket.requester_handle,
        requester_id: ticket.user_id,
      },
      user: {
        id: ticketPeerId(ticket.id),
        name: `Ticket #${ticket.ticket_number}`,
        avatar_id: ticket.requester_avatar_id,
        last_active_at: null,
      },
      messages,
    }, { headers: { "Cache-Control": "private, no-store" } });
  }

  if (peer) {
    const user = await db().prepare("SELECT id, CASE WHEN avatar_data IS NOT NULL THEN id END AS avatar_id, last_active_at, favorite_color, COALESCE(NULLIF(trim(COALESCE(first_name, '') || ' ' || COALESCE(last_name, '')), ''), name) AS name FROM users WHERE id = ?").get(peer);
    if (!user) return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
    await ensureMessageReadAt();
    await db().prepare("UPDATE direct_messages SET read_at = CURRENT_TIMESTAMP WHERE recipient_id = ? AND sender_id = ? AND read_at IS NULL").run(account.id, peer);
    const messages = await db().prepare(`SELECT id, sender_id, recipient_id, body, item_id, created_at, read_at,
      ${mediaJsonSelect("message", "direct_messages.id")} FROM direct_messages
      WHERE (sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?)
      ORDER BY created_at ASC, rowid ASC LIMIT 200`).all(account.id, peer, peer, account.id);
    return NextResponse.json({ user, messages }, { headers: { "Cache-Control": "private, no-store" } });
  }

  const dmThreads = await db().prepare(`SELECT users.id, CASE WHEN users.avatar_data IS NOT NULL THEN users.id END AS avatar_id, users.last_active_at, COALESCE(NULLIF(trim(COALESCE(users.first_name, '') || ' ' || COALESCE(users.last_name, '')), ''), users.name) AS name,
    messages.id AS message_id, messages.body, messages.sender_id, messages.created_at,
    ${mediaJsonSelect("message", "messages.id")}, 'dm' AS kind FROM users JOIN direct_messages AS messages
    ON users.id = CASE WHEN messages.sender_id = ? THEN messages.recipient_id ELSE messages.sender_id END
    WHERE (messages.sender_id = ? OR messages.recipient_id = ?)
    AND messages.rowid = (SELECT MAX(latest.rowid) FROM direct_messages AS latest
      WHERE (latest.sender_id = ? AND latest.recipient_id = users.id)
         OR (latest.recipient_id = ? AND latest.sender_id = users.id))
    ORDER BY messages.created_at DESC, messages.rowid DESC LIMIT 50`).all(account.id, account.id, account.id, account.id, account.id) as ThreadRow[];

  const tickets = await ticketThreadsFor(account.id, canManageTickets(account.role));
  const groups = await groupThreadsForUser(account.id);
  const threads = [...dmThreads, ...tickets, ...groups]
    .sort((left, right) => right.created_at.localeCompare(left.created_at) || right.message_id.localeCompare(left.message_id))
    .slice(0, 50);

  return NextResponse.json({ threads }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const account = await currentAccountWithRole();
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

  const ticketId = parseTicketPeer(recipient);
  if (ticketId) {
    if (!body || body.length > 2000) return NextResponse.json({ error: "Escribe un mensaje válido." }, { status: 400 });
    if (media.length) return NextResponse.json({ error: "Los tickets solo aceptan texto por ahora." }, { status: 400 });
    const ticket = await supportTicketById(ticketId);
    if (!ticket || !canAccessTicket(ticket, account.id, account.role)) {
      return NextResponse.json({ error: "Ticket no encontrado." }, { status: 404 });
    }
    if (ticket.status === "closed") {
      return NextResponse.json({ error: "Este ticket está cerrado." }, { status: 400 });
    }
    await ensureTicketOpenerMessage(ticket);
    const id = randomUUID();
    await batch([
      ["INSERT INTO support_ticket_messages (id, ticket_id, sender_id, body) VALUES (?, ?, ?, ?)", id, ticketId, account.id, body],
      ["INSERT INTO support_ticket_reads (ticket_id, user_id, last_read_message_id) VALUES (?, ?, ?) ON CONFLICT(ticket_id, user_id) DO UPDATE SET last_read_message_id = excluded.last_read_message_id", ticketId, account.id, id],
    ]);
    return NextResponse.json({ id, peer: ticketPeerId(ticketId) }, { status: 201 });
  }

  const groupId = parseGroupPeer(recipient);
  if (groupId) {
    if ((!body && !media.length) || body.length > 2000) return NextResponse.json({ error: "Escribe un mensaje válido." }, { status: 400 });
    try {
      const id = await postGroupMessage(groupId, account.id, body || " ");
      try { await saveMedia("message", id, account.id, media); }
      catch (error) {
        await db().prepare("DELETE FROM chat_group_messages WHERE id = ? AND sender_id = ?").run(id, account.id);
        if (error instanceof MediaError) return NextResponse.json({ error: error.message }, { status: 413 });
        throw error;
      }
      return NextResponse.json({ id, peer: groupPeerId(groupId) }, { status: 201 });
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "No pudimos enviar el mensaje." }, { status: 400 });
    }
  }

  if (!recipient || recipient === account.id || (!body && !media.length) || body.length > 2000)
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
