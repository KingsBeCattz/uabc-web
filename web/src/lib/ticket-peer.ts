export const ticketPeerPrefix = "ticket:";

export function ticketPeerId(ticketId: string) {
  return `${ticketPeerPrefix}${ticketId}`;
}

export function parseTicketPeer(peer: string | null | undefined) {
  if (!peer?.startsWith(ticketPeerPrefix)) return null;
  const id = peer.slice(ticketPeerPrefix.length);
  return /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}
