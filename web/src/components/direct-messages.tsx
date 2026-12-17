"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Avatar, Button, Card } from "@heroui/react";
import { Send, UserRound } from "lucide-react";

type Thread = { id: string; name: string; avatar_id: string | null; body: string; created_at: string };
type Message = { id: string; sender_id: string; body: string; created_at: string };

export function DirectMessages({ userId, peer, onPeerChange }: {
  userId: string; peer: string | null; onPeerChange: (peer: string | null) => void;
}) {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [peerName, setPeerName] = useState("");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let current = true;
    const refresh = async () => {
      try {
        const response = await fetch(peer ? `/api/messages?peer=${encodeURIComponent(peer)}` : "/api/messages", { cache: "no-store" });
        if (!response.ok) throw new Error("No pudimos cargar tus mensajes.");
        const data = await response.json();
        if (!current) return;
        if (peer) { setMessages(data.messages); setPeerName(data.user.name); }
        else setThreads(data.threads);
      } catch { if (current) setError("No pudimos cargar tus mensajes."); }
    };
    void refresh();
    const timer = window.setInterval(refresh, 10000);
    return () => { current = false; window.clearInterval(timer); };
  }, [peer]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!peer || !draft.trim() || sending) return;
    setSending(true); setError("");
    try {
      const response = await fetch("/api/messages", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipient: peer, body: draft }),
      });
      if (!response.ok) throw new Error((await response.json()).error ?? "No pudimos enviar el mensaje.");
      setDraft("");
      const updated = await fetch(`/api/messages?peer=${encodeURIComponent(peer)}`, { cache: "no-store" }).then(result => result.json());
      setMessages(updated.messages);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos enviar el mensaje."); }
    finally { setSending(false); }
  }

  return <Card className="direct-messages">
    <aside className="direct-messages-list" aria-label="Conversaciones">
      <h2>Conversaciones</h2>
      {threads.length ? threads.map(thread => <button key={thread.id} type="button" className={peer === thread.id ? "is-active" : ""}
        onClick={() => onPeerChange(thread.id)}>
        <Avatar size="sm">{thread.avatar_id && <Avatar.Image src={`/api/auth/avatar?user=${encodeURIComponent(thread.avatar_id)}`} alt="" />}<Avatar.Fallback><UserRound size={16} /></Avatar.Fallback></Avatar><span><strong>{thread.name}</strong><small>{thread.body}</small></span>
      </button>) : <p>Aún no tienes conversaciones.</p>}
    </aside>
    <section className="direct-messages-chat" aria-label={peerName ? `Chat con ${peerName}` : "Chat"}>
      {peer ? <><header><Button variant="ghost" size="sm" onPress={() => onPeerChange(null)}>←</Button><strong>{peerName || "Conversación"}</strong></header>
        <div className="direct-messages-thread">{messages.map(message => <p key={message.id} className={message.sender_id === userId ? "is-mine" : ""}>{message.body}</p>)}</div>
        {error && <p role="alert" className="direct-messages-error">{error}</p>}
        <form onSubmit={event => void send(event)}><input aria-label="Mensaje" value={draft} onChange={event => setDraft(event.target.value)}
          maxLength={2000} placeholder="Escribe un mensaje" /><Button type="submit" variant="primary" isIconOnly aria-label="Enviar mensaje"
          isDisabled={!draft.trim() || sending}><Send size={17} /></Button></form></>
        : <div className="direct-messages-empty">Elige una conversación para escribir.</div>}
    </section>
  </Card>;
}
