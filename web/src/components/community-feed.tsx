"use client";

import { useState } from "react";
import { CalendarDays, Heart, Send, Star, Store, Utensils } from "lucide-react";

export type FeedPost = { id: string; body: string; created_at: string; author: string };

const examples = [
  { id: "example-1", author: "Mariana R.", time: "Hace 2 h", body: "¿Alguien ya armó su horario para el próximo semestre? Estoy buscando una opción sin clases los viernes.", initials: "MR" },
  { id: "example-2", author: "Diego A.", time: "Ayer", body: "Encontré mis apuntes de Álgebra Superior. Si a alguien le sirven para repasar, se los puedo compartir.", initials: "DA" },
  { id: "example-3", author: "Sofía M.", time: "Hace 2 días", body: "¿Qué lugar cerca del campus recomiendan para comer entre clases? Tengo una hora libre al mediodía.", initials: "SM" },
];

const activity = [
  { id: "schedule", icon: CalendarDays, name: "Valeria C.", action: "creó un horario", detail: "Cinco materias organizadas para el semestre.", time: "Hace 35 min" },
  { id: "rating", icon: Star, name: "Jorge P.", action: "calificó a un profesor", detail: "Nueva opinión en el ranking de docentes.", time: "Hace 1 h" },
  { id: "food", icon: Utensils, name: "Ana L.", action: "reseñó un lugar para comer", detail: "Una recomendación cerca del campus.", time: "Hace 3 h" },
  { id: "market", icon: Store, name: "Carlos N.", action: "agregó un producto al marketplace", detail: "Libro de cálculo en buen estado.", time: "Ayer" },
];

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");
}

function PostCard({ author, body, time, avatar, isExample }: { author: string; body: string; time: string; avatar?: boolean; isExample?: boolean }) {
  const [liked, setLiked] = useState(false);
  return <article className="feed-card">
    <header className="feed-card-head">
      <span className="feed-avatar" data-own={avatar || undefined} style={avatar ? { backgroundImage: "url('/api/auth/avatar')" } : undefined} aria-hidden="true">{avatar ? null : initials(author)}</span>
      <div className="feed-card-author"><strong>{author}</strong><span>{time}{isExample ? " · Ejemplo" : ""}</span></div>
    </header>
    <p className="feed-card-body">{body}</p>
    <div className="feed-card-actions">
      <button type="button" aria-label={liked ? "Quitar me gusta" : "Me gusta"} aria-pressed={liked} onClick={() => setLiked((value) => !value)}><Heart size={18} fill={liked ? "currentColor" : "none"} />{liked ? "Te gusta" : "Me gusta"}</button>
    </div>
  </article>;
}

export function CommunityFeed({ username, hasAvatar, posts, onCreated }: {
  username: string;
  hasAvatar: boolean;
  posts: FeedPost[];
  onCreated: (post: FeedPost) => void;
}) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function publish() {
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "No pudimos publicar.");
      onCreated(result.post as FeedPost);
      setDraft("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos publicar.");
    } finally { setBusy(false); }
  }

  return <div className="feed-column">
    <section className="feed-composer" aria-label="Crear publicación">
      <div className="feed-composer-top">
        <span className="feed-avatar" data-own={hasAvatar || undefined} style={hasAvatar ? { backgroundImage: "url('/api/auth/avatar')" } : undefined} aria-hidden="true">{hasAvatar ? null : initials(username)}</span>
        <label className="feed-composer-field"><span className="sr-only">¿Qué quieres compartir?</span><textarea value={draft} maxLength={1000} rows={2} placeholder={`¿Qué está pasando, ${username}?`} onChange={(event) => { setDraft(event.target.value); setError(""); }} data-cuelume-type="" /></label>
      </div>
      {error && <p className="feed-error" role="alert">{error}</p>}
      <div className="feed-composer-bottom"><span>{draft.length}/1000</span><button type="button" disabled={!draft.trim() || busy} onClick={() => void publish()}>{busy ? "Publicando…" : "Publicar"}<Send size={16} aria-hidden="true" /></button></div>
    </section>

    {posts.length > 0 && <div className="feed-list">{posts.map((post) => <PostCard key={post.id} author={post.author} body={post.body} time={new Date(`${post.created_at.replace(" ", "T")}Z`).toLocaleDateString("es-MX", { day: "numeric", month: "short" })} avatar={hasAvatar && post.author === username} />)}</div>}

    <div className="feed-example-heading"><span>Así se verá tu comunidad</span><span>Contenido de ejemplo</span></div>
    <div className="feed-list">
      <PostCard {...examples[0]} isExample />
      {activity.slice(0, 2).map(({ id, icon: Icon, name, action, detail, time }) => <article className="feed-activity" key={id}><span className="feed-activity-icon"><Icon size={20} strokeWidth={1.8} aria-hidden="true" /></span><div><p><strong>{name}</strong> {action}</p><span>{detail}</span></div><time>{time}</time></article>)}
      <PostCard {...examples[1]} isExample />
      {activity.slice(2).map(({ id, icon: Icon, name, action, detail, time }) => <article className="feed-activity" key={id}><span className="feed-activity-icon"><Icon size={20} strokeWidth={1.8} aria-hidden="true" /></span><div><p><strong>{name}</strong> {action}</p><span>{detail}</span></div><time>{time}</time></article>)}
      <PostCard {...examples[2]} isExample />
    </div>
  </div>;
}
