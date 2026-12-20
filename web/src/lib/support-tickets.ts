import { db } from "@/lib/db";
import { canManageTickets } from "@/lib/staff";

export const ticketPeerPrefix = "ticket:";

export function ticketPeerId(ticketId: string) {
  return `${ticketPeerPrefix}${ticketId}`;
}

export function parseTicketPeer(peer: string | null | undefined) {
  if (!peer?.startsWith(ticketPeerPrefix)) return null;
  const id = peer.slice(ticketPeerPrefix.length);
  return /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}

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
