"use client";

import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { Avatar, Button, Card } from "@heroui/react";
import { ArrowLeft, ChevronDown, LifeBuoy, MessageCircle, Send, Trash2, UserRound } from "lucide-react";
import { defaultAvatarFor } from "@/lib/default-avatar";
import { MediaFilesPicker, MediaGallery } from "@/components/media-attachments";
import { playMessageTone, unlockMessageTone } from "@/lib/message-tone";
import { canManageTickets, canModerateMessages } from "@/lib/staff";
import { parseTicketPeer } from "@/lib/support-tickets";

type Thread = {
  id: string;
  name: string;
  avatar_id: string | null;
  last_active_at: string | null;
  sender_id: string;
  message_id: string;
  body: string;
  created_at: string;
  kind?: "dm" | "ticket";
  ticket_number?: number;
  ticket_status?: "open" | "closed";
};
type Message = {
  id: string;
  sender_id: string;
  body: string;
  media_json: string;
  created_at: string;
  read_at: string | null;
  sender_name?: string;
  sender_avatar_id?: string | null;
};
type Peer = { id: string; name: string; avatar_id: string | null; last_active_at: string | null };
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
  return <Avatar size={large ? "md" : "sm"} className={`direct-message-avatar${large ? " is-large" : ""}`}><Avatar.Image src={avatarId ? `/api/auth/avatar?user=${encodeURIComponent(avatarId)}` : defaultAvatarFor(name)} alt="" /><Avatar.Fallback><UserRound size={18} /></Avatar.Fallback></Avatar>;
}

export function DirectMessages({ userId, viewerRole, peer, onPeerChange, onUnreadChange, open, onToggle, unreadCount = 0 }: {
  userId: string; viewerRole?: string; peer: string | null; onPeerChange: (peer: string | null) => void; onUnreadChange: (count: number) => void; open: boolean; onToggle: () => void; unreadCount?: number;
}) {
  const canModerate = canModerateMessages(viewerRole);
  const staffTickets = canManageTickets(viewerRole);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [peerUser, setPeerUser] = useState<Peer | null>(null);
  const [ticket, setTicket] = useState<TicketInfo | null>(null);
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const threadScroll = useRef<HTMLDivElement>(null);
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

  const activity = peerUser?.last_active_at
    ? now - dateOf(peerUser.last_active_at).getTime() < 120_000 ? "Activo ahora" : `Activo ${timeAgo(peerUser.last_active_at, now)}`
    : ticket
      ? `${ticket.status === "open" ? "Abierto" : "Cerrado"} · ${ticket.subject}`
      : "Sin actividad reciente";
  const activeNow = activity === "Activo ahora";
  const headingName = ticket ? `Ticket #${ticket.ticket_number}` : (peerUser?.name ?? "Conversación");
  const headingDetail = ticket
    ? `${ticket.status === "open" ? "Abierto" : "Cerrado"}${staffTickets ? ` · ${ticket.requester}` : ""}`
    : activity;

  return <Card className="direct-messages" aria-label="Mensajes">
    <header className="direct-messages-header">
      <button type="button" className="direct-messages-mobile-toggle" aria-label="Abrir mensajes" onClick={onToggle}><MessageCircle size={21} strokeWidth={1.8} aria-hidden="true" /></button>
      {peer ? <>
        <Button variant="ghost" size="sm" isIconOnly aria-label="Volver a conversaciones" onPress={() => onPeerChange(null)}><ArrowLeft size={18} /></Button>
        {ticket ? <span className="direct-messages-ticket-icon" aria-hidden="true"><LifeBuoy size={18} /></span> : <PersonAvatar name={peerUser?.name ?? "Usuario"} avatarId={peerUser?.avatar_id ?? null} />}
        <span className="direct-messages-heading"><strong>{headingName}</strong><small>{ticket ? null : <i data-online={activeNow} />}{headingDetail}</small></span>
        {ticket && staffTickets && <Button variant="ghost" size="sm" className="direct-messages-ticket-status" isDisabled={statusBusy} onPress={() => void toggleTicketStatus()}>{ticket.status === "open" ? "Cerrar" : "Reabrir"}</Button>}
        <Button variant="ghost" size="sm" isIconOnly className="direct-messages-chat-toggle" aria-label={open ? "Cerrar mensajes" : "Abrir mensajes"} aria-expanded={open} onPress={onToggle}><ChevronDown size={19} /></Button>
      </> : <button type="button" className="direct-messages-toggle" aria-label={open ? "Cerrar mensajes" : unreadCount > 0 ? `Abrir mensajes, ${unreadCount} sin leer` : "Abrir mensajes"} aria-expanded={open} onClick={onToggle}><MessageCircle size={19} strokeWidth={1.8} aria-hidden="true" /><strong>Mensajes</strong>{unreadCount > 0 && !open && <span className="direct-messages-unread" aria-hidden="true">{unreadCount > 9 ? "9+" : unreadCount}</span>}<span className="direct-messages-toggle-spacer" aria-hidden="true" /><ChevronDown size={19} className="direct-messages-chevron" aria-hidden="true" /></button>}
    </header>
    {peer ? <section className="direct-messages-chat" aria-label={ticket ? `Ticket #${ticket.ticket_number}` : peerUser ? `Chat con ${peerUser.name}` : "Chat"} aria-hidden={!open} inert={!open}>
      {ticket && <div className="direct-messages-ticket-banner"><LifeBuoy size={14} aria-hidden="true" /><span>Ticket #{ticket.ticket_number} · {ticket.subject}</span></div>}
      <div className="direct-messages-thread" ref={threadScroll}>{messages.map((message, index) => <Fragment key={message.id}>
        {(index === 0 || dateOf(messages[index - 1].created_at).toDateString() !== dateOf(message.created_at).toDateString()) && <div className="direct-messages-date">{new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric" }).format(dateOf(message.created_at))}</div>}
        <div className={`direct-messages-bubble${message.sender_id === userId ? " is-mine" : ""}`}>
          {ticket && message.sender_id !== userId && message.sender_name && <strong className="direct-messages-sender">{message.sender_name}</strong>}
          <p>{message.body}</p>
          {!ticketPeer && <MediaGallery json={message.media_json} />}
          <div className="direct-messages-meta"><time dateTime={message.created_at}>{new Intl.DateTimeFormat("es-MX", { hour: "numeric", minute: "2-digit" }).format(dateOf(message.created_at))}</time>{!ticket && message.sender_id === userId && <span className="direct-messages-status" data-seen={Boolean(message.read_at)}>{message.read_at ? "Visto" : "Enviado"}</span>}{(canModerate || message.sender_id === userId) && <button type="button" className="direct-messages-delete" aria-label="Eliminar mensaje" onClick={() => void (async () => {
          if (!window.confirm("¿Eliminar este mensaje?")) return;
          const response = await fetch(`/api/messages/${encodeURIComponent(message.id)}`, { method: "DELETE" });
          if (!response.ok) {
            const result = await response.json().catch(() => null) as { error?: string } | null;
            setError(result?.error ?? "No pudimos eliminar el mensaje.");
            return;
          }
          setMessages((current) => current.filter((item) => item.id !== message.id));
        })()}><Trash2 size={12} aria-hidden="true" /></button>}</div></div>
      </Fragment>)}</div>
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
                onEmojiSelect={emoji => setDraft(value => (value + emoji).slice(0, 2000))}
              />
            )}
            <input
              aria-label="Mensaje"
              value={draft}
              onChange={event => setDraft(event.target.value)}
              maxLength={2000}
              placeholder={ticket ? "Responder al ticket" : "Escribe un mensaje"}
            />
            <Button type="submit" variant="primary" isIconOnly aria-label="Enviar mensaje" isDisabled={(!draft.trim() && !files.length) || sending}>
              <Send size={17} />
            </Button>
          </div>
        </form>
      )}
    </section> : <section className="direct-messages-list" aria-label="Conversaciones" aria-hidden={!open} inert={!open}>
      {threads.length ? threads.map(thread => <button key={thread.id} type="button" className={thread.kind === "ticket" || thread.id.startsWith("ticket:") ? "is-ticket" : undefined} onClick={() => { setNow(Date.now()); onPeerChange(thread.id); }}>
        {thread.kind === "ticket" || thread.id.startsWith("ticket:")
          ? <span className="direct-messages-ticket-avatar" aria-hidden="true"><LifeBuoy size={18} /></span>
          : <PersonAvatar name={thread.name} avatarId={thread.avatar_id} large />}
        <span className="direct-messages-row-main"><strong>{thread.name}</strong><small>{thread.sender_id === userId && <b>Tú:</b>}<span className="direct-messages-preview">{thread.body}</span><time dateTime={thread.created_at}>· {timeAgo(thread.created_at, now)}</time></small></span>
      </button>) : <div className="direct-messages-empty"><MessageCircle size={24} strokeWidth={1.6} /><strong>Aún no tienes conversaciones</strong><span>Cuando escribas a alguien, su chat aparecerá aquí.</span></div>}
      {error && <p role="alert" className="direct-messages-error">{error}</p>}
    </section>}
  </Card>;
}
