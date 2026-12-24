"use client";

import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Card } from "@heroui/react";
import { ArrowLeft, Camera, Check, ChevronDown, LifeBuoy, LogOut, MessageCircle, Plus, Send, Settings2, Trash2, UsersRound, X } from "lucide-react";
import { defaultAvatarFor } from "@/lib/default-avatar";
import { MediaFilesPicker, MediaGallery, pasteAttachedImages } from "@/components/media-attachments";
import { playMessageTone, unlockMessageTone } from "@/lib/message-tone";
import { canManageTickets, canModerateMessages } from "@/lib/staff";
import { parseTicketPeer } from "@/lib/ticket-peer";
import { parseGroupPeer } from "@/lib/group-peer";
import { LevelBadge } from "@/components/level-badge";
import { isEmojiOnlyText } from "@/lib/emoji-text";
import { accentCssVars } from "@/lib/profile-accents";
import { insertAtRange, restoreCaret, selectionRangeFrom, type CaretRange } from "@/lib/caret-text";

type Thread = {
  id: string;
  name: string;
  avatar_id: string | null;
  last_active_at: string | null;
  sender_id: string;
  message_id: string;
  body: string;
  created_at: string;
  kind?: "dm" | "ticket" | "group";
  sender_name?: string | null;
  ticket_number?: number;
  ticket_status?: "open" | "closed";
  media_json?: string;
};

type PresenceState = "active" | "away" | "offline";

function presenceFromLastActive(lastActiveAt: string | null | undefined, now: number): PresenceState {
  if (!lastActiveAt) return "offline";
  const age = now - dateOf(lastActiveAt).getTime();
  if (!Number.isFinite(age) || age < 0) return "offline";
  if (age < 120_000) return "active";
  if (age < 900_000) return "away";
  return "offline";
}

function PresenceDot({ state }: { state: PresenceState }) {
  const label = state === "active" ? "Activo" : state === "away" ? "Ausente" : "Desconectado";
  return <i className="direct-messages-presence" data-state={state} aria-label={label} title={label} />;
}
type Message = {
  id: string;
  sender_id: string;
  body: string;
  media_json: string;
  created_at: string;
  read_at: string | null;
  sender_name?: string;
  sender_avatar_id?: string | null;
  sender_favorite_color?: string | null;
  is_system?: number;
};

function groupAnnouncementText(message: Message) {
  const body = message.body.trim();
  const actor = message.sender_name?.trim();
  if (!actor) return body;
  const lowered = body.replace(/^(\p{L})/u, (character) => character.toLocaleLowerCase("es-MX"));
  return `${actor} ${lowered}`;
}
type Peer = { id: string; name: string; avatar_id: string | null; last_active_at: string | null; favorite_color?: string | null };
type TicketInfo = {
  id: string;
  peer: string;
  ticket_number: number;
  subject: string;
  status: "open" | "closed";
  requester: string;
  requester_handle: string | null;
  requester_id: string;
};
type GroupInfo = { id: string; peer: string; name: string; created_by: string; member_count: number; has_avatar?: number };
type GroupMember = { id: string; name: string; username: string | null; avatar_id: string | null; is_owner: number };
type FriendOption = { id: string; name: string; username: string | null; avatar_id: string | null; xp: number };

function dateOf(value: string): Date {
  return new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z");
}

function timeAgo(value: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - dateOf(value).getTime()) / 60_000));
  if (!Number.isFinite(minutes)) return "";
  if (minutes < 1) return "ahora";
  if (minutes < 60) return `hace ${minutes} min`;
  if (minutes < 1440) return `hace ${Math.floor(minutes / 60)} h`;
  const days = Math.floor(minutes / 1440);
  return `hace ${days} ${days === 1 ? "día" : "días"}`;
}

function PersonAvatar({ name, avatarId, large = false }: { name: string; avatarId: string | null; large?: boolean }) {
  return <span className={`direct-message-avatar${large ? " is-large" : ""}`} aria-hidden="true"><img src={avatarId ? `/api/auth/avatar?user=${encodeURIComponent(avatarId)}` : defaultAvatarFor(name)} alt="" /></span>;
}

function GroupAvatar({ groupId, name, hasAvatar, large = false }: { groupId: string; name: string; hasAvatar?: boolean; large?: boolean }) {
  if (hasAvatar) {
    return <span className={`direct-message-avatar${large ? " is-large" : ""}`} aria-hidden="true"><img src={`/api/messages/groups/${encodeURIComponent(groupId)}/avatar`} alt="" /></span>;
  }
  return <span className={`direct-messages-group-avatar${large ? " is-large" : ""}`} aria-hidden="true"><UsersRound size={large ? 20 : 16} /></span>;
}

export function DirectMessages({ userId, viewerRole, viewerAccent, peer, onPeerChange, onUnreadChange, open, onToggle, unreadCount = 0, onOpenFullProfile }: {
  userId: string; viewerRole?: string; viewerAccent?: string | null; peer: string | null; onPeerChange: (peer: string | null) => void; onUnreadChange: (count: number) => void; open: boolean; onToggle: () => void; unreadCount?: number; onOpenFullProfile?: (userId: string) => void;
}) {
  const mineAccentStyle = accentCssVars("dm-mine", viewerAccent);
  const canModerate = canModerateMessages(viewerRole);
  const staffTickets = canManageTickets(viewerRole);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [peerUser, setPeerUser] = useState<Peer | null>(null);
  const [ticket, setTicket] = useState<TicketInfo | null>(null);
  const [group, setGroup] = useState<GroupInfo | null>(null);
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [managingGroup, setManagingGroup] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [editGroupName, setEditGroupName] = useState("");
  const [friends, setFriends] = useState<FriendOption[]>([]);
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([]);
  const [groupBusy, setGroupBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const threadScroll = useRef<HTMLDivElement>(null);
  const draftFieldRef = useRef<HTMLInputElement>(null);
  const draftSelection = useRef<CaretRange | null>(null);
  const activePeer = useRef<string | null>(peer);
  const activeOpen = useRef(open);
  const onUnreadRef = useRef(onUnreadChange);
  const seen = useRef<Record<string, string>>({});
  const notified = useRef<Record<string, string>>({});
  const lastThreadMessage = useRef<string | null>(null);
  const initialized = useRef(false);
  activePeer.current = peer;
  activeOpen.current = open;
  onUnreadRef.current = onUnreadChange;
  const ticketPeer = Boolean(parseTicketPeer(peer));
  const groupPeer = Boolean(parseGroupPeer(peer));

  function updateUnread(nextThreads: Thread[]) {
    const firstPass = !initialized.current;
    if (firstPass) {
      const stored = window.localStorage.getItem(`uabc-messages-seen:${userId}`);
      try { seen.current = JSON.parse(stored ?? "{}"); }
      catch { seen.current = {}; }
      initialized.current = true;
      if (stored === null) for (const thread of nextThreads) seen.current[thread.id] = thread.message_id;
      for (const thread of nextThreads) notified.current[thread.id] = thread.message_id;
    }
    let changed = false;
    let shouldChime = false;
    for (const thread of nextThreads) {
      const viewing = activeOpen.current && activePeer.current === thread.id;
      if (viewing || thread.sender_id === userId) {
        if (seen.current[thread.id] !== thread.message_id) { seen.current[thread.id] = thread.message_id; changed = true; }
      }
      if (notified.current[thread.id] !== thread.message_id) {
        if (!firstPass && thread.sender_id !== userId && !viewing) shouldChime = true;
        notified.current[thread.id] = thread.message_id;
      }
    }
    if (changed || initialized.current) window.localStorage.setItem(`uabc-messages-seen:${userId}`, JSON.stringify(seen.current));
    onUnreadRef.current(nextThreads.filter(thread => thread.sender_id !== userId && seen.current[thread.id] !== thread.message_id).length);
    if (shouldChime) playMessageTone();
  }

  useEffect(() => {
    const unlock = () => unlockMessageTone();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => { if (open) setNow(Date.now()); }, [open]);

  useEffect(() => {
    let current = true;
    const refresh = async () => {
      try {
        const response = await fetch("/api/messages", { cache: "no-store" });
        if (!response.ok) throw new Error("No pudimos cargar tus mensajes.");
        const data = await response.json();
        if (current) { setThreads(data.threads); updateUnread(data.threads); setError(""); }
      } catch { if (current) setError("No pudimos cargar tus mensajes."); }
    };
    void refresh();
    const timer = window.setInterval(refresh, 10000);
    return () => { current = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => { if (open && peer) updateUnread(threads); }, [open, peer, threads]);

  useEffect(() => {
    if (!peer) return;
    setPeerUser(null);
    setTicket(null);
    setGroup(null);
    setMessages([]);
    lastThreadMessage.current = null;
    let current = true;
    const refresh = async () => {
      try {
        const response = await fetch(`/api/messages?peer=${encodeURIComponent(peer)}`, { cache: "no-store" });
        if (!response.ok) throw new Error("No pudimos cargar la conversación.");
        const data = await response.json();
        if (current) {
          setMessages(data.messages);
          setPeerUser(data.user);
          setTicket(data.ticket ?? null);
          setGroup(data.group ?? null);
          setError("");
        }
      } catch { if (current) setError("No pudimos cargar la conversación."); }
    };
    void refresh();
    const timer = window.setInterval(refresh, 10000);
    return () => { current = false; window.clearInterval(timer); };
  }, [peer]);

  useEffect(() => {
    if (!peer || !messages.length) return;
    const last = messages[messages.length - 1];
    if (lastThreadMessage.current === null) {
      lastThreadMessage.current = last.id;
      return;
    }
    if (last.id === lastThreadMessage.current) return;
    lastThreadMessage.current = last.id;
    if (last.sender_id !== userId) playMessageTone();
  }, [messages, peer, userId]);

  useEffect(() => { if (threadScroll.current) threadScroll.current.scrollTop = threadScroll.current.scrollHeight; }, [messages]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!peer || (!draft.trim() && !files.length) || sending) return;
    if (ticketPeer && files.length) {
      setError("Los tickets solo aceptan texto por ahora.");
      return;
    }
    if (ticket?.status === "closed") {
      setError("Este ticket está cerrado.");
      return;
    }
    setSending(true); setError("");
    try {
      const form = new FormData();
      form.set("recipient", peer);
      form.set("body", draft);
      if (!ticketPeer) files.forEach(file => form.append("media", file));
      const response = await fetch("/api/messages", { method: "POST", body: form });
      if (!response.ok) throw new Error((await response.json()).error ?? "No pudimos enviar el mensaje.");
      setDraft("");
      setFiles([]);
      const [updated, recent] = await Promise.all([
        fetch(`/api/messages?peer=${encodeURIComponent(peer)}`, { cache: "no-store" }),
        fetch("/api/messages", { cache: "no-store" }),
      ]);
      if (updated.ok) {
        const data = await updated.json();
        setMessages(data.messages);
        setTicket(data.ticket ?? null);
      }
      if (recent.ok) { const next = (await recent.json()).threads as Thread[]; setThreads(next); updateUnread(next); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos enviar el mensaje."); }
    finally { setSending(false); }
  }

  async function toggleTicketStatus() {
    if (!ticket || !staffTickets || statusBusy) return;
    setStatusBusy(true);
    setError("");
    try {
      const response = await fetch("/api/support", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ticket.id, status: ticket.status === "open" ? "closed" : "open" }),
      });
      const result = await response.json().catch(() => null) as { ticket?: TicketInfo; error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "No pudimos actualizar el ticket.");
      setTicket((current) => current && result?.ticket ? { ...current, status: result.ticket.status } : current);
      const recent = await fetch("/api/messages", { cache: "no-store" });
      if (recent.ok) {
        const next = (await recent.json()).threads as Thread[];
        setThreads(next);
        updateUnread(next);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos actualizar el ticket.");
    } finally {
      setStatusBusy(false);
    }
  }

  async function refreshThreads() {
    const recent = await fetch("/api/messages", { cache: "no-store" });
    if (!recent.ok) return;
    const next = (await recent.json()).threads as Thread[];
    setThreads(next);
    updateUnread(next);
  }

  async function loadFriends() {
    const response = await fetch("/api/messages/groups", { cache: "no-store" });
    const result = await response.json().catch(() => null) as { friends?: FriendOption[]; error?: string } | null;
    if (!response.ok) throw new Error(result?.error ?? "No pudimos cargar tus amigos.");
    setFriends(result?.friends ?? []);
  }

  async function openGroupComposer() {
    setManagingGroup(false);
    setCreatingGroup(true);
    setError("");
    setGroupName("");
    setSelectedFriends([]);
    if (!open) onToggle();
    try {
      await loadFriends();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos cargar tus amigos.");
      setCreatingGroup(false);
    }
  }

  async function createGroup() {
    if (groupBusy) return;
    setGroupBusy(true);
    setError("");
    try {
      const response = await fetch("/api/messages/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: groupName, memberIds: selectedFriends }),
      });
      const result = await response.json().catch(() => null) as { group?: GroupInfo; error?: string } | null;
      if (!response.ok || !result?.group) throw new Error(result?.error ?? "No pudimos crear el grupo.");
      setCreatingGroup(false);
      onPeerChange(result.group.peer);
      await refreshThreads();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos crear el grupo.");
    } finally {
      setGroupBusy(false);
    }
  }

  async function openGroupSettings() {
    if (!group) return;
    setCreatingGroup(false);
    setManagingGroup(true);
    setError("");
    setEditGroupName(group.name);
    setSelectedFriends([]);
    try {
      const response = await fetch(`/api/messages/groups/${encodeURIComponent(group.id)}`, { cache: "no-store" });
      const result = await response.json().catch(() => null) as { group?: GroupInfo; members?: GroupMember[]; error?: string } | null;
      if (!response.ok || !result?.group) throw new Error(result?.error ?? "No pudimos cargar el grupo.");
      setGroup(result.group);
      setGroupMembers(result.members ?? []);
      setEditGroupName(result.group.name);
      if (result.group.created_by === userId) await loadFriends();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos cargar el grupo.");
      setManagingGroup(false);
    }
  }

  async function patchGroup(body: Record<string, unknown>) {
    if (!group || groupBusy) return;
    setGroupBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/messages/groups/${encodeURIComponent(group.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => null) as { group?: GroupInfo; members?: GroupMember[]; error?: string } | null;
      if (!response.ok || !result?.group) throw new Error(result?.error ?? "No pudimos actualizar el grupo.");
      setGroup(result.group);
      setGroupMembers(result.members ?? []);
      setEditGroupName(result.group.name);
      setSelectedFriends([]);
      await refreshThreads();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos actualizar el grupo.");
    } finally {
      setGroupBusy(false);
    }
  }

  async function uploadGroupAvatar(file: File | null, clear = false) {
    if (!group || groupBusy) return;
    setGroupBusy(true);
    setError("");
    try {
      const form = new FormData();
      if (clear) form.set("clear", "1");
      else if (file) form.set("avatar", file);
      else throw new Error("Elige una foto para el grupo.");
      const response = await fetch(`/api/messages/groups/${encodeURIComponent(group.id)}/avatar`, { method: "POST", body: form });
      const result = await response.json().catch(() => null) as { group?: GroupInfo; error?: string } | null;
      if (!response.ok || !result?.group) throw new Error(result?.error ?? "No pudimos actualizar la foto.");
      setGroup(result.group);
      await refreshThreads();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos actualizar la foto.");
    } finally {
      setGroupBusy(false);
    }
  }

  async function leaveGroup() {
    if (!group || groupBusy) return;
    if (!window.confirm(`¿Salir de “${group.name}”?`)) return;
    setGroupBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/messages/groups/${encodeURIComponent(group.id)}`, { method: "DELETE" });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "No pudimos salir del grupo.");
      setManagingGroup(false);
      setGroup(null);
      setGroupMembers([]);
      onPeerChange(null);
      await refreshThreads();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos salir del grupo.");
    } finally {
      setGroupBusy(false);
    }
  }

  const isGroupOwner = Boolean(group && group.created_by === userId);
  const addableFriends = friends.filter((friend) => !groupMembers.some((member) => member.id === friend.id));

  const activity = peerUser?.last_active_at
    ? now - dateOf(peerUser.last_active_at).getTime() < 120_000 ? "Activo ahora" : `Activo ${timeAgo(peerUser.last_active_at, now)}`
    : ticket
      ? `${ticket.status === "open" ? "Abierto" : "Cerrado"} · ${ticket.subject}`
      : group
        ? `${group.member_count} ${group.member_count === 1 ? "miembro" : "miembros"}`
        : "Sin actividad reciente";
  const activeNow = activity === "Activo ahora";
  const headingName = ticket ? `Ticket #${ticket.ticket_number}` : group ? group.name : (peerUser?.name ?? "Conversación");
  const headingDetail = ticket
    ? `${ticket.status === "open" ? "Abierto" : "Cerrado"}${staffTickets ? ` · ${ticket.requester}` : ""}`
    : activity;
  const canOpenPeerProfile = Boolean(onOpenFullProfile && peerUser && !ticketPeer && !groupPeer);

  return <Card className="direct-messages" aria-label="Mensajes">
    <header className="direct-messages-header">
      <button type="button" className="direct-messages-mobile-toggle" aria-label="Abrir mensajes" onClick={onToggle}><MessageCircle size={21} strokeWidth={1.8} aria-hidden="true" /></button>
      {peer ? <>
        <Button variant="ghost" size="sm" isIconOnly aria-label="Volver a conversaciones" onPress={() => onPeerChange(null)}><ArrowLeft size={18} /></Button>
        {ticket ? <span className="direct-messages-ticket-icon" aria-hidden="true"><LifeBuoy size={18} /></span>
          : group ? <GroupAvatar groupId={group.id} name={group.name} hasAvatar={Boolean(group.has_avatar)} />
          : canOpenPeerProfile
            ? <button type="button" className="direct-messages-profile-trigger" aria-label={`Ver perfil de ${peerUser?.name ?? "usuario"}`} onClick={() => onOpenFullProfile?.(peerUser!.id)}><PersonAvatar name={peerUser?.name ?? "Usuario"} avatarId={peerUser?.avatar_id ?? null} /></button>
            : <PersonAvatar name={peerUser?.name ?? "Usuario"} avatarId={peerUser?.avatar_id ?? null} />}
        {canOpenPeerProfile
          ? <button type="button" className="direct-messages-heading is-button" onClick={() => onOpenFullProfile?.(peerUser!.id)}><strong>{headingName}</strong><small><i data-online={activeNow} />{headingDetail}</small></button>
          : group
            ? <button type="button" className="direct-messages-heading is-button" onClick={() => void openGroupSettings()}><strong>{headingName}</strong><small>{headingDetail}</small></button>
            : <span className="direct-messages-heading"><strong>{headingName}</strong><small>{ticket ? null : <i data-online={activeNow} />}{headingDetail}</small></span>}
        {ticket && staffTickets && <Button variant="ghost" size="sm" className="direct-messages-ticket-status" isDisabled={statusBusy} onPress={() => void toggleTicketStatus()}>{ticket.status === "open" ? "Cerrar" : "Reabrir"}</Button>}
        {group && <Button variant="ghost" size="sm" isIconOnly className="direct-messages-group-settings" aria-label="Ajustes del grupo" aria-pressed={managingGroup} onPress={() => managingGroup ? setManagingGroup(false) : void openGroupSettings()}><Settings2 size={17} /></Button>}
        <Button variant="ghost" size="sm" isIconOnly className="direct-messages-chat-toggle" aria-label={open ? "Cerrar mensajes" : "Abrir mensajes"} aria-expanded={open} onPress={onToggle}><ChevronDown size={19} /></Button>
      </> : <div className="direct-messages-toggle-row">
        <button type="button" className="direct-messages-toggle" aria-label={open ? "Cerrar mensajes" : unreadCount > 0 ? `Abrir mensajes, ${unreadCount} sin leer` : "Abrir mensajes"} aria-expanded={open} onClick={onToggle}><MessageCircle size={19} strokeWidth={1.8} aria-hidden="true" /><strong>Mensajes</strong>{unreadCount > 0 && !open && <span className="direct-messages-unread" aria-hidden="true">{unreadCount > 9 ? "9+" : unreadCount}</span>}<span className="direct-messages-toggle-spacer" aria-hidden="true" /></button>
        <button type="button" className="direct-messages-header-action" aria-label="Nuevo grupo" onClick={() => void openGroupComposer()}><Plus size={18} strokeWidth={1.9} aria-hidden="true" /></button>
        <button type="button" className="direct-messages-header-action direct-messages-chevron-button" aria-label={open ? "Cerrar mensajes" : "Abrir mensajes"} aria-expanded={open} onClick={onToggle}><ChevronDown size={19} className="direct-messages-chevron" aria-hidden="true" data-open={open || undefined} /></button>
      </div>}
    </header>
    {peer ? <section className="direct-messages-chat" aria-label={ticket ? `Ticket #${ticket.ticket_number}` : group ? `Grupo ${group.name}` : peerUser ? `Chat con ${peerUser.name}` : "Chat"} aria-hidden={!open} inert={!open}>
      {ticket && <div className="direct-messages-ticket-banner"><LifeBuoy size={14} aria-hidden="true" /><span>Ticket #{ticket.ticket_number} · {ticket.subject}</span></div>}
      {group && managingGroup ? <div className="direct-messages-group-settings-panel">
        <div className="direct-messages-group-settings-head">
          <div>
            <strong>Ajustes del grupo</strong>
            <small>{group.member_count} {group.member_count === 1 ? "miembro" : "miembros"}</small>
          </div>
          <Button variant="ghost" size="sm" isIconOnly aria-label="Cerrar ajustes" onPress={() => setManagingGroup(false)}><X size={16} /></Button>
        </div>
        <div className="direct-messages-group-settings-scroll">
          <div className="direct-messages-group-identity">
            <div className="direct-messages-group-photo">
              <GroupAvatar groupId={group.id} name={group.name} hasAvatar={Boolean(group.has_avatar)} large />
              {isGroupOwner && <label className="direct-messages-group-photo-upload" title="Cambiar foto">
                <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Cambiar foto del grupo" disabled={groupBusy} onChange={(event) => { const file = event.target.files?.[0] ?? null; event.target.value = ""; if (file) void uploadGroupAvatar(file); }} />
                <Camera size={14} aria-hidden="true" />
              </label>}
            </div>
            {isGroupOwner ? <div className="direct-messages-group-name-row">
              <label className="sr-only" htmlFor="direct-messages-group-edit-name">Nombre del grupo</label>
              <input id="direct-messages-group-edit-name" value={editGroupName} maxLength={60} placeholder="Nombre del grupo" onChange={(event) => setEditGroupName(event.target.value)} />
              <Button variant="primary" size="sm" isIconOnly aria-label="Guardar nombre" isDisabled={groupBusy || !editGroupName.trim() || editGroupName.trim() === group.name} onPress={() => void patchGroup({ name: editGroupName })}><Check size={16} /></Button>
            </div> : <p className="direct-messages-group-readonly-name">{group.name}</p>}
            {isGroupOwner && Boolean(group.has_avatar) && <button type="button" className="direct-messages-group-clear-photo" disabled={groupBusy} onClick={() => void uploadGroupAvatar(null, true)}>Quitar foto</button>}
          </div>
          <section className="direct-messages-group-block">
            <h3>Miembros</h3>
            <ul className="direct-messages-group-people" aria-label="Miembros del grupo">
              {groupMembers.map((member) => <li key={member.id}>
                <PersonAvatar name={member.name} avatarId={member.avatar_id} />
                <span><strong>{member.name}</strong><small>{member.is_owner ? "Creador" : member.username ? `@${member.username}` : "Miembro"}</small></span>
                {isGroupOwner && member.id !== userId && <button type="button" className="direct-messages-group-remove" disabled={groupBusy} aria-label={`Eliminar a ${member.name}`} onClick={() => void patchGroup({ removeMemberId: member.id })}><Trash2 size={14} /></button>}
              </li>)}
            </ul>
          </section>
          {isGroupOwner && addableFriends.length > 0 && <section className="direct-messages-group-block">
            <h3>Agregar amigos</h3>
            <div className="direct-messages-group-people is-picker" role="group" aria-label="Amigos para agregar">
              {addableFriends.map((friend) => {
                const selected = selectedFriends.includes(friend.id);
                return <button type="button" key={friend.id} data-selected={selected || undefined} aria-pressed={selected} onClick={() => setSelectedFriends((current) => selected ? current.filter((id) => id !== friend.id) : [...current, friend.id])}>
                  <PersonAvatar name={friend.name} avatarId={friend.avatar_id} />
                  <span><strong>{friend.name}<LevelBadge xp={friend.xp ?? 0} /></strong>{friend.username ? <small>@{friend.username}</small> : null}</span>
                </button>;
              })}
            </div>
            <Button variant="primary" size="sm" className="direct-messages-group-add" isDisabled={groupBusy || selectedFriends.length < 1} onPress={() => void patchGroup({ addMemberIds: selectedFriends })}>{groupBusy ? "Agregando…" : selectedFriends.length ? `Agregar (${selectedFriends.length})` : "Agregar"}</Button>
          </section>}
        </div>
        <div className="direct-messages-group-settings-foot">
          <Button variant="outline" size="sm" className="direct-messages-leave-group" isDisabled={groupBusy} onPress={() => void leaveGroup()}><LogOut size={14} aria-hidden="true" />Salir del grupo</Button>
        </div>
      </div> : <>
      <div className="direct-messages-thread" ref={threadScroll} style={mineAccentStyle}>{messages.map((message, index) => {
        const bodyText = message.body.trim();
        const emojiOnly = Boolean(bodyText) && isEmojiOnlyText(bodyText);
        const mine = message.sender_id === userId;
        const theirName = message.sender_name?.trim() || (!ticket && !group && !mine ? peerUser?.name : "") || "";
        const theirAvatar = message.sender_avatar_id ?? (!ticket && !group && !mine ? peerUser?.avatar_id ?? null : null);
        const theirAccentStyle = !mine && !group && !ticket
          ? accentCssVars("dm", message.sender_favorite_color ?? peerUser?.favorite_color)
          : undefined;
        const showTheirIdentity = !mine && !message.is_system && Boolean(theirName || theirAvatar);
        return <Fragment key={message.id}>
        {(index === 0 || dateOf(messages[index - 1].created_at).toDateString() !== dateOf(message.created_at).toDateString()) && <div className="direct-messages-date">{new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric" }).format(dateOf(message.created_at))}</div>}
        {message.is_system ? <div className="direct-messages-announcement" role="status">
          <span>{groupAnnouncementText(message)}</span>
        </div> : <div className={`direct-messages-entry${mine ? " is-mine" : " is-theirs"}`} style={theirAccentStyle}>
          {showTheirIdentity && <PersonAvatar name={theirName || "Usuario"} avatarId={theirAvatar} />}
          <div className={`direct-messages-bubble${mine ? " is-mine" : ""}${emojiOnly ? " is-emoji-only" : ""}`}>
          {showTheirIdentity && theirName && (
            group && onOpenFullProfile
              ? <button type="button" className="direct-messages-sender is-button" onClick={() => onOpenFullProfile(message.sender_id)}>{theirName}</button>
              : !ticket && !group && onOpenFullProfile && peerUser
                ? <button type="button" className="direct-messages-sender is-button" onClick={() => onOpenFullProfile(peerUser.id)}>{theirName}</button>
                : <strong className="direct-messages-sender">{theirName}</strong>
          )}
          {bodyText ? <p className={emojiOnly ? "is-emoji-only" : undefined}>{bodyText}</p> : null}
          {!ticketPeer && <MediaGallery json={message.media_json} />}
          <div className="direct-messages-meta"><time dateTime={message.created_at}>{new Intl.DateTimeFormat("es-MX", { hour: "numeric", minute: "2-digit" }).format(dateOf(message.created_at))}</time>{!ticket && !group && mine && <span className="direct-messages-status" data-seen={Boolean(message.read_at)}>{message.read_at ? "Visto" : "Enviado"}</span>}{(canModerate || mine) && !group && <button type="button" className="direct-messages-delete" aria-label="Eliminar mensaje" onClick={() => void (async () => {
          if (!window.confirm("¿Eliminar este mensaje?")) return;
          const response = await fetch(`/api/messages/${encodeURIComponent(message.id)}`, { method: "DELETE" });
          if (!response.ok) {
            const result = await response.json().catch(() => null) as { error?: string } | null;
            setError(result?.error ?? "No pudimos eliminar el mensaje.");
            return;
          }
          setMessages((current) => current.filter((item) => item.id !== message.id));
        })()}><Trash2 size={12} aria-hidden="true" /></button>}</div></div>
        </div>}
      </Fragment>;
      })}</div>
      {error && <p role="alert" className="direct-messages-error">{error}</p>}
      {ticket?.status === "closed" ? (
        <p className="direct-messages-closed">Este ticket está cerrado.</p>
      ) : (
        <form onSubmit={event => void send(event)}>
          <div className="direct-messages-compose-row">
            {!ticketPeer && (
              <MediaFilesPicker
                files={files}
                onChange={setFiles}
                compact
                inline
                onEmojiSelect={(emoji) => {
                  setDraft((value) => {
                    const field = draftFieldRef.current;
                    const live = field && document.activeElement === field ? selectionRangeFrom(field) : draftSelection.current;
                    const next = insertAtRange(value, emoji, live, 2000);
                    draftSelection.current = { start: next.caret, end: next.caret };
                    requestAnimationFrame(() => restoreCaret(draftFieldRef.current, next.caret));
                    return next.value;
                  });
                }}
              />
            )}
            <input
              ref={draftFieldRef}
              aria-label="Mensaje"
              value={draft}
              onChange={(event) => { setDraft(event.target.value); draftSelection.current = selectionRangeFrom(event.currentTarget); }}
              onSelect={(event) => { draftSelection.current = selectionRangeFrom(event.currentTarget); }}
              onClick={(event) => { draftSelection.current = selectionRangeFrom(event.currentTarget); }}
              onKeyUp={(event) => { draftSelection.current = selectionRangeFrom(event.currentTarget); }}
              onBlur={(event) => { draftSelection.current = selectionRangeFrom(event.currentTarget); }}
              onPaste={(event) => {
                if (ticketPeer) return;
                const pasteError = pasteAttachedImages(event, files, setFiles);
                if (pasteError) setError(pasteError);
              }}
              maxLength={2000}
              placeholder={ticket ? "Responder al ticket" : group ? "Mensaje al grupo" : "Escribe un mensaje"}
            />
            <Button type="submit" variant="primary" isIconOnly aria-label="Enviar mensaje" isDisabled={(!draft.trim() && !files.length) || sending}>
              <Send size={17} />
            </Button>
          </div>
        </form>
      )}
      </>}
    </section> : <section className="direct-messages-list" aria-label="Conversaciones" aria-hidden={!open} inert={!open}>
      {creatingGroup && <div className="direct-messages-group-composer">
        <strong>Nuevo grupo con amigos</strong>
        <label className="sr-only" htmlFor="direct-messages-group-name">Nombre del grupo</label>
        <input id="direct-messages-group-name" value={groupName} maxLength={60} placeholder="Nombre del grupo" onChange={(event) => setGroupName(event.target.value)} />
        <div className="direct-messages-friend-picker" role="group" aria-label="Amigos para el grupo">
          {friends.length ? friends.map((friend) => {
            const selected = selectedFriends.includes(friend.id);
            return <button type="button" key={friend.id} className="direct-messages-friend-option" data-selected={selected || undefined} aria-pressed={selected} onClick={() => setSelectedFriends((current) => selected ? current.filter((id) => id !== friend.id) : [...current, friend.id])}>
              <PersonAvatar name={friend.name} avatarId={friend.avatar_id} />
              <span><strong>{friend.name}<LevelBadge xp={friend.xp ?? 0} /></strong>{friend.username ? <small>@{friend.username}</small> : null}</span>
            </button>;
          }) : <p className="direct-messages-group-empty">Agrega amigos para crear un grupo.</p>}
        </div>
        <div className="direct-messages-group-actions">
          <Button variant="outline" size="sm" onPress={() => setCreatingGroup(false)}>Cancelar</Button>
          <Button variant="primary" size="sm" isDisabled={groupBusy || !groupName.trim() || selectedFriends.length < 1} onPress={() => void createGroup()}>{groupBusy ? "Creando…" : "Crear grupo"}</Button>
        </div>
      </div>}
      {threads.length ? threads.map(thread => {
        const isTicketThread = thread.kind === "ticket" || thread.id.startsWith("ticket:");
        const isGroupThread = thread.kind === "group" || thread.id.startsWith("group:");
        const groupId = isGroupThread ? thread.id.slice("group:".length) : "";
        const preview = thread.body.trim() || (thread.media_json && thread.media_json !== "[]" ? "Foto" : "Mensaje");
        const senderLabel = thread.sender_id === userId
          ? "Tú"
          : (thread.sender_name?.trim() || (isGroupThread ? "Alguien" : ""));
        const showSender = isGroupThread || thread.sender_id === userId;
        const presence = isTicketThread ? null : presenceFromLastActive(thread.last_active_at, now);
        return <button key={thread.id} type="button" className={isTicketThread ? "is-ticket" : isGroupThread ? "is-group" : undefined} onClick={() => { setNow(Date.now()); setManagingGroup(false); onPeerChange(thread.id); }}>
          <span className="direct-messages-avatar-wrap">
            {isTicketThread
              ? <span className="direct-messages-ticket-avatar" aria-hidden="true"><LifeBuoy size={18} /></span>
              : isGroupThread
                ? <GroupAvatar groupId={groupId} name={thread.name} hasAvatar={Boolean(thread.avatar_id)} large />
                : <PersonAvatar name={thread.name} avatarId={thread.avatar_id} large />}
            {presence && <PresenceDot state={presence} />}
          </span>
          <span className="direct-messages-row-main"><strong>{thread.name}</strong><small>{showSender && senderLabel && <b>{senderLabel}:</b>}<span className="direct-messages-preview">{preview}</span><time dateTime={thread.created_at}>· {timeAgo(thread.created_at, now)}</time></small></span>
        </button>;
      }) : <div className="direct-messages-empty"><MessageCircle size={24} strokeWidth={1.6} /><strong>Aún no tienes conversaciones</strong><span>Cuando escribas a alguien, su chat aparecerá aquí.</span></div>}
      {error && <p role="alert" className="direct-messages-error">{error}</p>}
    </section>}
  </Card>;
}
