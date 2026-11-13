"use client";

import Link from "next/link";
import { Avatar, Button, Card, Typography } from "@heroui/react";
import { Bell, CalendarDays, GraduationCap, LogOut, MapPin, MessageSquare, Store, UserRound, Utensils } from "lucide-react";
import type { FeedPostRow, MarketplaceItemRow, ReviewRow } from "@/lib/db";

export type DashboardAccount = { id: string; email: string; name: string; campus: string | null; faculty: string | null; career: string | null; bio: string | null; savedPlans: number };

export function ProfileSection({ account, username, hasAvatar, items }: { account: DashboardAccount; username: string; hasAvatar: boolean; items: MarketplaceItemRow[] }) {
  return <div className="dashboard-section-stack">
    <Card className="dashboard-profile-card"><Avatar size="lg">{hasAvatar && <Avatar.Image src="/api/auth/avatar" alt="" />}<Avatar.Fallback><UserRound size={28} /></Avatar.Fallback></Avatar><div><Typography type="h2">{account.name}</Typography><Typography type="body-sm" color="muted">@{username}</Typography>{account.bio && <p>{account.bio}</p>}</div></Card>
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

export function FoodSection({ posts, onFeed }: { posts: FeedPostRow[]; onFeed: () => void }) {
  const mentions = posts.filter((post) => /comer|comida|restaurante|caf[eé]|tacos|burrito|lonche/i.test(post.body)).slice(0, 8);
  return <div className="dashboard-section-stack"><Card className="dashboard-info-card"><Typography type="h3">Recomendaciones de la comunidad</Typography><Typography type="body-sm" color="muted">Conversaciones sobre dónde comer cerca del campus.</Typography>{mentions.length ? <div className="dashboard-activity-list">{mentions.map((post) => <div key={post.id}><span className="dashboard-activity-icon"><Utensils size={18} /></span><p><strong>{post.author}</strong><small>{post.body}</small></p></div>)}</div> : <div className="dashboard-empty-state"><MapPin size={24} /><Typography type="body-sm" color="muted">Todavía no hay recomendaciones.</Typography></div>}<Button variant="outline" onPress={onFeed}>Compartir una recomendación</Button></Card></div>;
}
