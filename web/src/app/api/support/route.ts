import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentAccountWithRole } from "@/lib/auth";
import { allSupportTickets, db, supportTicketsFor } from "@/lib/db";
import { batch } from "@/lib/platform";
import { canManageTickets } from "@/lib/staff";
import { nextTicketNumber, ticketPeerId } from "@/lib/support-tickets";

export const runtime = "nodejs";

function refuseCrossSite(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  return Boolean(site && site !== "same-origin" && site !== "none");
}

export async function GET() {
  const account = await currentAccountWithRole();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const staff = canManageTickets(account.role);
  return NextResponse.json({
    staff,
    tickets: staff ? await allSupportTickets() : await supportTicketsFor(account.id),
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: Request) {
  if (refuseCrossSite(request)) return NextResponse.json({ error: "Solicitud no permitida." }, { status: 403 });
  const account = await currentAccountWithRole();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  if (!canManageTickets(account.role)) return NextResponse.json({ error: "Solo el staff puede cambiar tickets." }, { status: 403 });
  const input = await request.json().catch(() => null) as { id?: unknown; status?: unknown } | null;
  if (typeof input?.id !== "string" || !["open", "closed"].includes(String(input?.status))) {
    return NextResponse.json({ error: "Ticket o estado inválido." }, { status: 400 });
  }
  const result = await db().prepare("UPDATE support_tickets SET status = ? WHERE id = ?").run(input.status, input.id);
  if (!result.changes) return NextResponse.json({ error: "No encontramos el ticket." }, { status: 404 });
  const ticket = await db().prepare(`SELECT support_tickets.id, support_tickets.ticket_number, subject, body, status, support_tickets.created_at,
    support_tickets.user_id AS requester_id,
    COALESCE(NULLIF(trim(COALESCE(users.first_name, '') || ' ' || COALESCE(users.last_name, '')), ''), users.name) AS requester
    FROM support_tickets JOIN users ON users.id = support_tickets.user_id WHERE support_tickets.id = ?`).get(input.id);
  return NextResponse.json({ ticket });
}

export async function POST(request: Request) {
  if (refuseCrossSite(request)) return NextResponse.json({ error: "Solicitud no permitida." }, { status: 403 });
  const account = await currentAccountWithRole();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const input = await request.json().catch(() => null) as { subject?: unknown; body?: unknown } | null;
  const subject = typeof input?.subject === "string" ? input.subject.trim() : "";
  const body = typeof input?.body === "string" ? input.body.trim() : "";
  if (subject.length < 4 || subject.length > 100) return NextResponse.json({ error: "Escribe un asunto de 4 a 100 caracteres." }, { status: 400 });
  if (body.length < 10 || body.length > 2000) return NextResponse.json({ error: "Describe el problema con 10 a 2000 caracteres." }, { status: 400 });

  const id = randomUUID();
  const messageId = randomUUID();
  const ticketNumber = await nextTicketNumber();
  await batch([
    ["INSERT INTO support_tickets (id, user_id, ticket_number, subject, body) VALUES (?, ?, ?, ?, ?)", id, account.id, ticketNumber, subject, body],
    ["INSERT INTO support_ticket_messages (id, ticket_id, sender_id, body) VALUES (?, ?, ?, ?)", messageId, id, account.id, body],
    ["INSERT INTO support_ticket_reads (ticket_id, user_id, last_read_message_id) VALUES (?, ?, ?)", id, account.id, messageId],
  ]);

  const ticket = await db().prepare(`SELECT id, ticket_number, subject, body, status, created_at, user_id AS requester_id
    FROM support_tickets WHERE id = ? AND user_id = ?`).get(id, account.id);

  return NextResponse.json({
    ticket,
    peer: ticketPeerId(id),
    notice: `Ticket #${ticketNumber} abierto. Sigue la conversación en Mensajes.`,
  }, { status: 201 });
}
