import { NextResponse } from "next/server";
import { currentAccountWithRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { batch } from "@/lib/platform";
import { canManageTickets, canModerateMessages } from "@/lib/staff";
import { canAccessTicket, supportTicketById } from "@/lib/support-tickets";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

function refuseCrossSite(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  return Boolean(site && site !== "same-origin" && site !== "none");
}

export async function DELETE(request: Request, context: Context) {
  if (refuseCrossSite(request)) return NextResponse.json({ error: "Solicitud no permitida." }, { status: 403 });
  const account = await currentAccountWithRole();
  if (!account) return NextResponse.json({ error: "Inicia sesión para eliminar el mensaje." }, { status: 401 });
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Mensaje inválido." }, { status: 400 });

  const ticketMessage = await db().prepare("SELECT id, ticket_id, sender_id FROM support_ticket_messages WHERE id = ?")
    .get(id) as { id: string; ticket_id: string; sender_id: string } | undefined;
  if (ticketMessage) {
    const ticket = await supportTicketById(ticketMessage.ticket_id);
    if (!ticket || !canAccessTicket(ticket, account.id, account.role)) {
      return NextResponse.json({ error: "Mensaje no encontrado." }, { status: 404 });
    }
    const staff = canManageTickets(account.role);
    if (!staff && ticketMessage.sender_id !== account.id) {
      return NextResponse.json({ error: "Solo puedes eliminar tus mensajes." }, { status: 403 });
    }
    await batch([
      staff
        ? ["DELETE FROM support_ticket_messages WHERE id = ?", id]
        : ["DELETE FROM support_ticket_messages WHERE id = ? AND sender_id = ?", id, account.id],
    ]);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  }

  const existing = await db().prepare("SELECT id, sender_id, recipient_id FROM direct_messages WHERE id = ?")
    .get(id) as { id: string; sender_id: string; recipient_id: string } | undefined;
  if (!existing) return NextResponse.json({ error: "Mensaje no encontrado." }, { status: 404 });

  const moderator = canModerateMessages(account.role);
  const participant = existing.sender_id === account.id || existing.recipient_id === account.id;
  if (!moderator && existing.sender_id !== account.id) {
    return NextResponse.json({ error: "Solo puedes eliminar tus mensajes." }, { status: 403 });
  }
  if (!moderator && !participant) {
    return NextResponse.json({ error: "Mensaje no encontrado." }, { status: 404 });
  }

  await batch([
    ["DELETE FROM media_attachments WHERE owner_type = 'message' AND owner_id = ?", id],
    moderator
      ? ["DELETE FROM direct_messages WHERE id = ?", id]
      : ["DELETE FROM direct_messages WHERE id = ? AND sender_id = ?", id, account.id],
  ]);

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}
