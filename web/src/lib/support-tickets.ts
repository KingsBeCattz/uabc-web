import { db } from "@/lib/db";
import { canManageTickets } from "@/lib/staff";

export { parseTicketPeer, ticketPeerId, ticketPeerPrefix } from "@/lib/ticket-peer";

export type SupportTicketAccess = {
  id: string;
  ticket_number: number;
  subject: string;
  body: string;
  status: "open" | "closed";
  created_at: string;
  user_id: string;
  requester: string;
  requester_avatar_id: string | null;
  requester_handle: string | null;
};

export async function supportTicketById(ticketId: string) {
  return await db().prepare(`SELECT support_tickets.id, support_tickets.ticket_number, support_tickets.subject, support_tickets.body,
    support_tickets.status, support_tickets.created_at, support_tickets.user_id,
    COALESCE(NULLIF(trim(COALESCE(users.first_name, '') || ' ' || COALESCE(users.last_name, '')), ''), users.name) AS requester,
    users.username AS requester_handle,
    CASE WHEN users.avatar_data IS NOT NULL THEN users.id END AS requester_avatar_id
    FROM support_tickets JOIN users ON users.id = support_tickets.user_id
    WHERE support_tickets.id = ?`).get(ticketId) as SupportTicketAccess | undefined;
}

export function canAccessTicket(ticket: Pick<SupportTicketAccess, "user_id">, accountId: string, role: string | null | undefined) {
  return ticket.user_id === accountId || canManageTickets(role);
}

export async function nextTicketNumber() {
  const row = await db().prepare("SELECT COALESCE(MAX(ticket_number), 0) + 1 AS next FROM support_tickets").get() as { next: number };
  return Number(row.next);
}

/** Ensure legacy tickets have an opener message so they show in Mensajes. */
export async function ensureTicketOpenerMessage(ticket: Pick<SupportTicketAccess, "id" | "user_id" | "body" | "created_at">) {
  const existing = await db().prepare("SELECT id FROM support_ticket_messages WHERE ticket_id = ? LIMIT 1").get(ticket.id);
  if (existing) return;
  await db().prepare("INSERT INTO support_ticket_messages (id, ticket_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(`${ticket.id}:opener`, ticket.id, ticket.user_id, ticket.body, ticket.created_at);
}
