"use client";

import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { Avatar } from "@heroui/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { play } from "cuelume";
import { ArrowRight, BarChart3, CalendarDays, Heart, MessageCircle, Send, Star, Store, Utensils, UserRound } from "lucide-react";
import type { FeedPostRow } from "@/lib/db";

export type FeedPost = FeedPostRow;
type FeedComment = { id: string; body: string; created_at: string; author: string; mine: number };
type Destination = "profesores" | "marketplace" | "comida";

const avatarPhotos = [
  "https://heroui-assets.nyc3.cdn.digitaloceanspaces.com/avatars/blue.jpg",
  "https://heroui-assets.nyc3.cdn.digitaloceanspaces.com/avatars/green.jpg",
  "https://heroui-assets.nyc3.cdn.digitaloceanspaces.com/avatars/purple.jpg",
];

function avatarFor(name: string) {
  return avatarPhotos[[...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % avatarPhotos.length];
}

function FeedAvatar({ name, own = false, hasAvatar = false }: { name: string; own?: boolean; hasAvatar?: boolean }) {
  return <Avatar size="sm" className="feed-avatar"><Avatar.Image src={own && hasAvatar ? "/api/auth/avatar" : avatarFor(name)} alt="" /><Avatar.Fallback><UserRound size={18} aria-hidden="true" /></Avatar.Fallback></Avatar>;
}

function timeAgo(value: string) {
  const date = new Date(value.replace(" ", "T") + "Z");
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (!Number.isFinite(minutes)) return "";
  if (minutes < 1) return "ahora";
  if (minutes < 60) return minutes + " min";
  if (minutes < 1440) return Math.floor(minutes / 60) + " h";
  if (minutes < 10080) return Math.floor(minutes / 1440) + " d";
  return new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short" }).format(date);
}

function PostCard({ post, username, hasAvatar, onUpdate }: {
  post: FeedPost; username: string; hasAvatar: boolean;
  onUpdate: (id: string, changes: Partial<FeedPost>) => void;
}) {
  const reducedMotion = useReducedMotion();
  const cardRef = useRef<HTMLElement>(null);
  const [commentOpen, setCommentOpen] = useState(false);
  const [comments, setComments] = useState<FeedComment[]>([]);
  const [commentText, setCommentText] = useState("");
  const [loadingComments, setLoadingComments] = useState(false);
  const [sendingComment, setSendingComment] = useState(false);
  const [commentError, setCommentError] = useState("");
  const [liking, setLiking] = useState(false);

  useEffect(() => {
    const node = cardRef.current;
    if (!node || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries[0]?.isIntersecting) return;
      observer.disconnect();
      void fetch("/api/feed/" + encodeURIComponent(post.id) + "/engagement", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "view" }),
      }).then((response) => response.ok ? response.json() : null)
        .then((result) => { if (result && typeof result.views === "number") onUpdate(post.id, { views: result.views }); })
        .catch(() => {});
    }, { threshold: 0.5 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [post.id]);

  async function toggleLike() {
    if (liking) return;
    setLiking(true);
    try {
      const response = await fetch("/api/feed/" + encodeURIComponent(post.id) + "/engagement", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "like" }),
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      onUpdate(post.id, { liked: result.liked ? 1 : 0, likes: result.likes });
    } catch { play("error", { theme: "bubble", emphasis: "subtle" }); }
    finally { setLiking(false); }
  }

  async function toggleComments() {
    if (commentOpen) { setCommentOpen(false); return; }
    setCommentOpen(true);
    setLoadingComments(true);
    setCommentError("");
    try {
      const response = await fetch("/api/feed/" + encodeURIComponent(post.id) + "/comments");
      if (!response.ok) throw new Error("No pudimos cargar los comentarios.");
      const result = await response.json();
      setComments(result.comments);
    } catch (cause) { setCommentError(cause instanceof Error ? cause.message : "No pudimos cargar los comentarios."); }
    finally { setLoadingComments(false); }
  }

  async function sendComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = commentText.trim();
    if (!body || sendingComment) return;
    setSendingComment(true);
    setCommentError("");
    try {
      const response = await fetch("/api/feed/" + encodeURIComponent(post.id) + "/comments", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "No pudimos publicar el comentario.");
      setComments((current) => [...current, result.comment]);
      setCommentText("");
      onUpdate(post.id, { comments: post.comments + 1 });
      play("success", { theme: "bubble", emphasis: "subtle" });
    } catch (cause) {
      setCommentError(cause instanceof Error ? cause.message : "No pudimos publicar el comentario.");
      play("error", { theme: "bubble", emphasis: "subtle" });
    } finally { setSendingComment(false); }
  }

  return <article className="feed-card" ref={cardRef}>
    <header className="feed-card-head"><FeedAvatar name={post.author} own={post.author === username} hasAvatar={hasAvatar} /><div className="feed-card-author"><strong>{post.author}</strong><span aria-label={"Publicado hace " + timeAgo(post.created_at)}>{timeAgo(post.created_at)}</span></div></header>
    <p className="feed-card-body">{post.body}</p>
    <div className="feed-card-actions" aria-label="Interacciones de la publicación">
      <motion.button type="button" aria-label={"Comentarios: " + post.comments} aria-expanded={commentOpen} onClick={() => void toggleComments()} data-cuelume-open={!commentOpen ? "" : undefined} data-cuelume-close={commentOpen ? "" : undefined} whileHover={reducedMotion ? undefined : { y: -2 }} whileTap={reducedMotion ? undefined : { scale: 0.9 }}><MessageCircle size={19} /><span>{post.comments}</span></motion.button>
      <motion.button type="button" aria-label={"Me gusta: " + post.likes} aria-pressed={Boolean(post.liked)} disabled={liking} onClick={() => void toggleLike()} data-cuelume-toggle="" whileHover={reducedMotion ? undefined : { y: -2 }} whileTap={reducedMotion ? undefined : { scale: 0.86 }}><Heart size={19} fill={post.liked ? "currentColor" : "none"} /><span>{post.likes}</span></motion.button>
      <span className="feed-views" aria-label={post.views + " vistas"}><BarChart3 size={19} /><span>{post.views}</span></span>
    </div>
    <AnimatePresence initial={false}>
      {commentOpen && <motion.div className="feed-comments" initial={reducedMotion ? false : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={reducedMotion ? undefined : { height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
        {loadingComments ? <p className="feed-comment-state">Cargando comentarios…</p> : comments.length ? <div className="feed-comment-list">{comments.map((comment) => <div className="feed-comment" key={comment.id}><FeedAvatar name={comment.author} own={Boolean(comment.mine)} hasAvatar={hasAvatar} /><div><strong>{comment.author}</strong><span>{timeAgo(comment.created_at)}</span><p>{comment.body}</p></div></div>)}</div> : <p className="feed-comment-state">Sé la primera persona en comentar.</p>}
        <form className="feed-comment-form" onSubmit={(event) => void sendComment(event)}><label className="sr-only" htmlFor={"comment-" + post.id}>Escribe un comentario</label><input id={"comment-" + post.id} value={commentText} maxLength={500} placeholder="Escribe un comentario" onChange={(event) => setCommentText(event.target.value)} data-cuelume-type="" /><button type="submit" disabled={!commentText.trim() || sendingComment} aria-label="Enviar comentario" data-cuelume-tap=""><Send size={16} /></button></form>
        {commentError && <p className="feed-error" role="alert">{commentError}</p>}
      </motion.div>}
    </AnimatePresence>
  </article>;
}

const activity = [
  { id: "schedule", icon: CalendarDays, name: "Valeria C.", action: "creó un horario", time: "35 min", detail: "Cinco materias organizadas para el semestre.", courses: ["Álgebra Superior", "Cálculo Diferencial", "Programación"], destination: null },
  { id: "rating", icon: Star, name: "Jorge P.", action: "calificó a un profesor", time: "1 h", detail: "Nueva opinión en el ranking de docentes.", courses: [], destination: "profesores" },
  { id: "food", icon: Utensils, name: "Ana L.", action: "reseñó un lugar para comer", time: "3 h", detail: "Una recomendación cerca del campus.", courses: [], destination: "comida" },
  { id: "market", icon: Store, name: "Carlos N.", action: "agregó un producto", time: "1 d", detail: "Libro de cálculo en buen estado.", courses: [], destination: "marketplace" },
] as const;

function ActivityCard({ item, onNavigate }: { item: typeof activity[number]; onNavigate: (destination: Destination) => void }) {
  const Icon = item.icon;
  return <article className="feed-activity"><span className="feed-activity-icon" aria-hidden="true"><Icon size={20} strokeWidth={1.8} /></span><div className="feed-activity-content"><p><strong>{item.name}</strong> {item.action}<span> · {item.time}</span></p><span>{item.detail}</span>{item.courses.length > 0 && <div className="feed-course-list">{item.courses.map((course) => <span key={course}>{course}</span>)}</div>}</div>{item.destination && <motion.button type="button" className="feed-activity-link" onClick={() => onNavigate(item.destination as Destination)} data-cuelume-navigate="" whileHover={{ x: 2 }} whileTap={{ scale: 0.96 }}>Ver <ArrowRight size={15} aria-hidden="true" /></motion.button>}</article>;
}

export function CommunityFeed({ username, hasAvatar, posts, onCreated, onUpdate, onNavigate }: {
  username: string; hasAvatar: boolean; posts: FeedPost[];
  onCreated: (post: FeedPost) => void;
  onUpdate: (id: string, changes: Partial<FeedPost>) => void;
  onNavigate: (destination: Destination) => void;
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
      const response = await fetch("/api/feed", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "No pudimos publicar.");
      onCreated(result.post as FeedPost);
      setDraft("");
      play("success", { theme: "bubble", emphasis: "subtle" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos publicar.");
      play("error", { theme: "bubble", emphasis: "subtle" });
    } finally { setBusy(false); }
  }

  return <div className="feed-column"><section className="feed-composer" aria-label="Crear publicación"><div className="feed-composer-top"><FeedAvatar name={username} own hasAvatar={hasAvatar} /><label className="feed-composer-field"><span className="sr-only">¿Qué quieres compartir?</span><textarea value={draft} maxLength={1000} rows={2} placeholder={"¿Qué está pasando, " + username + "?"} onChange={(event) => { setDraft(event.target.value); setError(""); }} data-cuelume-type="" /></label></div>{error && <p className="feed-error" role="alert">{error}</p>}<div className="feed-composer-bottom"><span>{draft.length}/1000</span><button type="button" disabled={!draft.trim() || busy} onClick={() => void publish()} data-cuelume-tap="">{busy ? "Publicando…" : "Publicar"}<Send size={16} aria-hidden="true" /></button></div></section><div className="feed-list">{posts.map((post, index) => <Fragment key={post.id}><PostCard post={post} username={username} hasAvatar={hasAvatar} onUpdate={onUpdate} />{index === 0 && <ActivityCard item={activity[0]} onNavigate={onNavigate} />}{index === 1 && <ActivityCard item={activity[1]} onNavigate={onNavigate} />}{index === 2 && <><ActivityCard item={activity[2]} onNavigate={onNavigate} /><ActivityCard item={activity[3]} onNavigate={onNavigate} /></>}</Fragment>)}{posts.length === 0 && activity.map((item) => <ActivityCard key={item.id} item={item} onNavigate={onNavigate} />)}</div></div>;
}
