"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Avatar, Button, Card, EmptyState, Typography } from "@heroui/react";
import { Bell, CalendarDays, GraduationCap, LifeBuoy, LogOut, MessageSquare, Store, UserRound, Utensils } from "lucide-react";
import { FeedMarkdown } from "@/components/feed-markdown";
import type { FeedPostRow, MarketplaceItemRow, ReviewRow, SupportTicketRow } from "@/lib/db";

export type DashboardAccount = { id: string; email: string; name: string; campus: string | null; faculty: string | null; career: string | null; bio: string | null; savedPlans: number; role: string };

export function ProfileSection({ account, username, hasAvatar, items }: { account: DashboardAccount; username: string; hasAvatar: boolean; items: MarketplaceItemRow[] }) {
  return <div className="dashboard-section-stack">
    <Card className="dashboard-profile-card"><Avatar size="lg">{hasAvatar && <Avatar.Image src="/api/auth/avatar" alt="" />}<Avatar.Fallback><UserRound size={28} /></Avatar.Fallback></Avatar><div><Typography type="h2">{account.name}</Typography><Typography type="body-sm" color="muted">@{username}</Typography>{account.bio && <p><FeedMarkdown body={account.bio} /></p>}</div></Card>
    <div className="dashboard-section-columns"><Card className="dashboard-info-card"><Typography type="h3">Tu información</Typography><dl><div><dt>Campus</dt><dd>{account.campus ?? "Sin elegir"}</dd></div><div><dt>Unidad académica</dt><dd>{account.faculty ?? "Sin elegir"}</dd></div><div><dt>Carrera</dt><dd>{account.career ?? "Sin elegir"}</dd></div></dl></Card><Card className="dashboard-info-card"><Typography type="h3">Tu actividad</Typography><p><CalendarDays size={17} />{account.savedPlans} horarios guardados</p><p><Store size={17} />{items.filter((item) => item.user_id === account.id).length} artículos publicados</p><Link href="/dashboard/horarios" className="dashboard-text-link">Ver mis horarios →</Link></Card></div>
  </div>;
}

export function NotificationsSection({ items, reviews, posts }: { items: MarketplaceItemRow[]; reviews: ReviewRow[]; posts: FeedPostRow[] }) {
  const activity = [
    ...items.slice(0, 3).map((item) => ({ id: `item-${item.id}`, label: `${item.seller} publicó ${item.title}`, detail: `Marketplace · Campus ${item.campus}`, icon: Store, time: item.created_at })),
    ...reviews.slice(0, 3).map((review) => ({ id: `review-${review.id}`, label: `${review.author} agregó una reseña de profesor`, detail: `${review.rating} de 5 estrellas`, icon: GraduationCap, time: review.created_at })),
    ...posts.slice(0, 3).map((post) => ({ id: `post-${post.id}`, label: `${post.author} publicó en el feed`, detail: post.body, icon: MessageSquare, time: post.created_at })),
  ].sort((a, b) => b.time.localeCompare(a.time)).slice(0, 8);
  return <Card className="dashboard-info-card"><Typography type="h3">Actividad reciente</Typography>{activity.length ? <div className="dashboard-activity-list">{activity.map(({ id, label, detail, icon: Icon }) => <div key={id}><span className="dashboard-activity-icon"><Icon size={18} aria-hidden="true" /></span><p><strong>{label}</strong><small>{detail}</small></p></div>)}</div> : <div className="dashboard-empty-state"><Bell size={24} /><Typography type="body-sm" color="muted">Aún no hay novedades de la comunidad.</Typography></div>}</Card>;
}

export function SettingsSection({ account, onProfile }: { account: DashboardAccount; onProfile: () => void }) {
  return <div className="dashboard-section-columns"><Card className="dashboard-info-card"><Typography type="h3">Cuenta</Typography><dl><div><dt>Correo</dt><dd>{account.email}</dd></div><div><dt>Campus</dt><dd>{account.campus ?? "Sin elegir"}</dd></div></dl><Button variant="outline" onPress={onProfile}><UserRound size={16} />Ver mi perfil</Button></Card><Card className="dashboard-info-card"><Typography type="h3">Sesión</Typography><Typography type="body-sm" color="muted">Tu sesión se conserva en este navegador.</Typography><form action="/api/auth/logout" method="post"><Button type="submit" variant="outline" className="dashboard-settings-logout" data-cuelume-close=""><LogOut size={16} />Cerrar sesión</Button></form></Card></div>;
}

export function FoodSection() {
  return <div className="dashboard-section-stack"><EmptyState className="dashboard-schedules-empty"><span className="dashboard-schedules-empty-icon"><Utensils size={26} strokeWidth={1.7} aria-hidden="true" /></span><Typography type="h3">Próximamente</Typography><Typography type="body-sm" color="muted">Pronto podrás descubrir lugares para comer cerca de tu campus.</Typography></EmptyState></div>;
}

export function SupportSection({ canManage, onOpenTicket }: { canManage: boolean; onOpenTicket: (peer: string) => void }) {
  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!canManage) return;
    const controller = new AbortController();
    fetch("/api/support", { signal: controller.signal }).then((response) => response.ok ? response.json() : null)
      .then((result) => { if (result?.tickets) setTickets(result.tickets); })
      .catch(() => {});
    return () => controller.abort();
  }, [canManage]);

  async function createTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subject, body }) });
      const result = await response.json() as { ticket?: SupportTicketRow; peer?: string; notice?: string; error?: string };
      if (!response.ok) throw new Error(result.error ?? "No pudimos crear el ticket.");
      if (canManage && result.ticket) setTickets((current) => [result.ticket!, ...current]);
      setSubject("");
      setBody("");
      setNotice(result.notice ?? "Ticket creado. Sigue la conversación en Mensajes.");
      if (result.peer) onOpenTicket(result.peer);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos crear el ticket."); }
    finally { setBusy(false); }
  }

  async function changeStatus(ticket: SupportTicketRow) {
    setError("");
    try {
      const response = await fetch("/api/support", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: ticket.id, status: ticket.status === "open" ? "closed" : "open" }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "No pudimos actualizar el ticket.");
      setTickets((current) => current.map((item) => item.id === ticket.id ? { ...item, status: result.ticket.status } : item));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos actualizar el ticket."); }
  }

  return <div className="dashboard-section-stack">
    <Card className="dashboard-info-card support-card">
      <Typography type="h3">Nuevo ticket</Typography>
      <Typography type="body-sm" color="muted">Al crear un ticket se abre un hilo en Mensajes como Ticket #N. El staff responde ahí.</Typography>
      <form className="support-form" onSubmit={(event) => void createTicket(event)}>
        <label>Asunto<input value={subject} onChange={(event) => setSubject(event.target.value)} required minLength={4} maxLength={100} placeholder="¿En qué necesitas ayuda?" /></label>
        <label>Cuéntanos qué pasó<textarea value={body} onChange={(event) => setBody(event.target.value)} required minLength={10} maxLength={2000} rows={4} placeholder="Incluye los detalles que nos ayuden a entenderlo" /></label>
        {error && <p className="marketplace-form-error" role="alert">{error}</p>}
        {notice && <p className="support-ticket-notice" role="status">{notice}</p>}
        <Button type="submit" variant="primary" isDisabled={busy}>{busy ? "Enviando…" : "Crear ticket"}</Button>
      </form>
    </Card>
    {canManage ? <Card className="dashboard-info-card support-card">
      <Typography type="h3">Tickets recibidos</Typography>
      {tickets.length ? <div className="support-ticket-list">{tickets.map((ticket) => <article key={ticket.id} className="support-ticket"><div><strong>Ticket #{ticket.ticket_number} · {ticket.subject}</strong><span className="support-ticket-status">{ticket.status === "open" ? "Abierto" : "Cerrado"}</span></div>{ticket.requester && <small>De {ticket.requester}</small>}<p>{ticket.body}</p><div className="support-ticket-meta"><small>{new Date(`${ticket.created_at.replace(" ", "T")}Z`).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" })}</small><div className="support-ticket-actions"><Button size="sm" variant="outline" onPress={() => onOpenTicket(`ticket:${ticket.id}`)}>Abrir en mensajes</Button><Button size="sm" variant="outline" onPress={() => void changeStatus(ticket)}>{ticket.status === "open" ? "Cerrar" : "Reabrir"}</Button></div></div></article>)}</div> : <div className="dashboard-empty-state"><LifeBuoy size={24} /><Typography type="body-sm" color="muted">Todavía no hay tickets.</Typography></div>}
    </Card> : <Card className="dashboard-info-card support-card">
      <Typography type="h3">Tus conversaciones</Typography>
      <Typography type="body-sm" color="muted">Los tickets no se listan aquí. Ábrelos en Mensajes; aparecen como Ticket #1, Ticket #2, etc.</Typography>
    </Card>}
  </div>;
}
