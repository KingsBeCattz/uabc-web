export const groupPeerPrefix = "group:";

export function groupPeerId(groupId: string) {
  return `${groupPeerPrefix}${groupId}`;
}

export function parseGroupPeer(peer: string | null | undefined) {
  if (!peer?.startsWith(groupPeerPrefix)) return null;
  const id = peer.slice(groupPeerPrefix.length);
  return /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}
