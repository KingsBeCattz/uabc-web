"use client";

import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import { Avatar, Button, Dropdown } from "@heroui/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { play } from "cuelume";
import { ArrowRight, BarChart3, Ellipsis, Flag, Heart, MessageCircle, Send, UserRound } from "lucide-react";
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
  const [reportMessage, setReportMessage] = useState("");
  const [reportStatus, setReportStatus] = useState<"success" | "error">("success");

  async function reportPost() {
    setReportMessage("");
    try {
      const response = await fetch("/api/feed/" + encodeURIComponent(post.id) + "/report", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "No pudimos registrar el reporte.");
      setReportStatus("success");
      setReportMessage("Reporte recibido.");
      play("success", { theme: "bubble", emphasis: "subtle" });
    } catch (cause) {
      setReportStatus("error");
      setReportMessage(cause instanceof Error ? cause.message : "No pudimos registrar el reporte.");
      play("error", { theme: "bubble", emphasis: "subtle" });
    }
  }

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

  return <article className="feed-card" ref={cardRef} id={`post-${post.id}`}>
    <FeedAvatar name={post.author} own={post.author === username} hasAvatar={hasAvatar} />
    <div className="feed-card-main">
      <header className="feed-card-head"><div className="feed-card-author"><strong>{post.author}</strong><span aria-label={"Publicado hace " + timeAgo(post.created_at)}>· {timeAgo(post.created_at)}</span></div><Dropdown><Dropdown.Trigger className="feed-more" aria-label="Opciones de la publicación" data-cuelume-open=""><Ellipsis size={20} aria-hidden="true" /></Dropdown.Trigger><Dropdown.Popover placement="bottom end"><Dropdown.Menu onAction={() => void reportPost()}><Dropdown.Item id="report"><Flag size={16} aria-hidden="true" />Reportar publicación</Dropdown.Item></Dropdown.Menu></Dropdown.Popover></Dropdown></header>
    <p className="feed-card-body">{post.body}</p>
    <div className="feed-card-actions" aria-label="Interacciones de la publicación">
      {Boolean(post.allow_post_likes) && <Button variant="ghost" size="sm" className="feed-action" aria-label={"Me gusta: " + post.likes} aria-pressed={Boolean(post.liked)} isDisabled={liking} onPress={() => void toggleLike()} data-cuelume-toggle=""><Heart size={18} fill={post.liked ? "currentColor" : "none"} /><span>{post.likes}</span></Button>}
      <Button variant="ghost" size="sm" className="feed-action" aria-label={"Comentarios: " + post.comments} aria-expanded={commentOpen} onPress={() => void toggleComments()} data-cuelume-open={!commentOpen ? "" : undefined} data-cuelume-close={commentOpen ? "" : undefined}><MessageCircle size={18} /><span>{post.comments}</span></Button>
      <span className="feed-views" aria-label={post.views + " vistas"}><BarChart3 size={19} /><span>{post.views}</span></span>
    </div>
    {reportMessage && <p className="feed-report-message" data-status={reportStatus} role="status">{reportMessage}</p>}
    <AnimatePresence initial={false}>
      {commentOpen && <motion.div className="feed-comments" initial={reducedMotion ? false : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={reducedMotion ? undefined : { height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
        {loadingComments ? <p className="feed-comment-state">Cargando comentarios…</p> : comments.length ? <div className="feed-comment-list">{comments.map((comment) => <div className="feed-comment" key={comment.id}><FeedAvatar name={comment.author} own={Boolean(comment.mine)} hasAvatar={hasAvatar} /><div><strong>{comment.author}</strong><span>{timeAgo(comment.created_at)}</span><p>{comment.body}</p></div></div>)}</div> : <p className="feed-comment-state">Sé la primera persona en comentar.</p>}
        {Boolean(post.allow_post_comments) ? <form className="feed-comment-form" onSubmit={(event) => void sendComment(event)}><label className="sr-only" htmlFor={"comment-" + post.id}>Escribe un comentario</label><input id={"comment-" + post.id} value={commentText} maxLength={500} placeholder="Escribe un comentario" onChange={(event) => setCommentText(event.target.value)} data-cuelume-type="" /><Button type="submit" variant="primary" size="sm" isIconOnly isDisabled={!commentText.trim() || sendingComment} aria-label="Enviar comentario" data-cuelume-tap=""><Send size={16} /></Button></form> : <p className="feed-comment-state">Comentarios desactivados.</p>}
        {commentError && <p className="feed-error" role="alert">{commentError}</p>}
      </motion.div>}
    </AnimatePresence>
    </div>
  </article>;
}

const activity = [
  { id: "schedule", name: "Valeria C.", action: "creó un horario", time: "35 min", detail: "Cinco materias organizadas para el semestre.", destination: null },
  { id: "rating", name: "Jorge P.", action: "calificó a un profesor", time: "1 h", detail: "Nueva opinión en el ranking de docentes.", destination: "profesores" },
  { id: "food", name: "Ana L.", action: "reseñó un lugar para comer", time: "3 h", detail: "Una recomendación cerca del campus.", destination: "comida" },
  { id: "market", name: "Carlos N.", action: "agregó un producto", time: "1 d", detail: "Libro de cálculo en buen estado.", destination: "marketplace" },
] as const;

const scheduleDays = ["Lun", "Mar", "Mié", "Jue", "Vie"];
const scheduleHours = ["08:00", "09:00", "10:00", "11:00"];
const scheduleEvents: Record<string, { name: string; tone: number }> = {
  "0-0": { name: "Álgebra", tone: 0 }, "0-2": { name: "Programación", tone: 2 },
  "1-1": { name: "Cálculo", tone: 4 }, "1-3": { name: "Inglés", tone: 3 },
  "2-0": { name: "Álgebra", tone: 0 }, "2-2": { name: "Comunicación", tone: 5 },
  "3-1": { name: "Cálculo", tone: 4 }, "3-2": { name: "Programación", tone: 2 },
  "4-0": { name: "Inglés", tone: 3 }, "4-2": { name: "Comunicación", tone: 5 },
};

function SchedulePreview() {
  return <div className="feed-schedule-preview" aria-label="Vista previa del horario de Valeria, de lunes a viernes">
    <div className="feed-schedule-grid">
      <span className="feed-schedule-corner">Hora</span>
      {scheduleDays.map((day) => <span className="feed-schedule-day" key={day}>{day}</span>)}
      {scheduleHours.map((hour, row) => <Fragment key={hour}>
        <span className="feed-schedule-hour">{hour}</span>
        {scheduleDays.map((day, column) => {
          const event = scheduleEvents[`${column}-${row}`];
          return <span className="feed-schedule-cell" key={day}>{event && <span className={`feed-schedule-event tone-${event.tone}`} title={`${event.name} · ${hour}`}>{event.name}</span>}</span>;
        })}
      </Fragment>)}
    </div>
  </div>;
}

function ActivityCard({ item, onNavigate }: { item: typeof activity[number]; onNavigate: (destination: Destination) => void }) {
  const photo = item.id === "rating" ? { src: "/assets/feed/professor.jpg", alt: "Clase universitaria" }
    : item.id === "food" ? { src: "/assets/feed/food.jpg", alt: "Burrito servido con limón" }
      : { src: "/assets/feed/books.jpg", alt: "Libros apilados" };
  return <article className="feed-activity" data-kind={item.id}>
    <div className="feed-activity-head"><FeedAvatar name={item.name} /><p><strong>{item.name}</strong> {item.action}<span> · {item.time}</span></p></div>
    <div className="feed-activity-content" data-schedule={item.id === "schedule"}>
      {item.id !== "schedule" && <Image className="feed-activity-photo" src={photo.src} alt={photo.alt} width={108} height={78} />}
      <div className="feed-activity-detail"><span>{item.detail}</span>{item.id === "schedule" && <SchedulePreview />}</div>
      {item.destination && <Button variant="outline" size="sm" className="feed-activity-link" onPress={() => onNavigate(item.destination as Destination)} data-cuelume-navigate="">Ver <ArrowRight size={15} aria-hidden="true" /></Button>}
    </div>
  </article>;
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

  return <div className="feed-column"><section className="feed-composer" aria-label="Crear publicación"><div className="feed-composer-top"><FeedAvatar name={username} own hasAvatar={hasAvatar} /><label className="feed-composer-field"><span className="sr-only">¿Qué quieres compartir?</span><textarea value={draft} maxLength={1000} rows={2} placeholder={"¿Qué está pasando, " + username + "?"} onChange={(event) => { setDraft(event.target.value); setError(""); }} data-cuelume-type="" /></label></div>{error && <p className="feed-error" role="alert">{error}</p>}<div className="feed-composer-bottom"><span>{draft.length}/1000</span><Button type="button" size="sm" variant="primary" isDisabled={!draft.trim() || busy} onPress={() => void publish()} data-cuelume-tap="">{busy ? "Publicando…" : "Publicar"}<Send size={16} aria-hidden="true" /></Button></div></section><div className="feed-list">{posts.map((post, index) => <Fragment key={post.id}><PostCard post={post} username={username} hasAvatar={hasAvatar} onUpdate={onUpdate} />{index === 0 && <ActivityCard item={activity[0]} onNavigate={onNavigate} />}{index === 1 && <ActivityCard item={activity[1]} onNavigate={onNavigate} />}{index === 2 && <><ActivityCard item={activity[2]} onNavigate={onNavigate} /><ActivityCard item={activity[3]} onNavigate={onNavigate} /></>}</Fragment>)}{posts.length === 0 && activity.map((item) => <ActivityCard key={item.id} item={item} onNavigate={onNavigate} />)}</div></div>;
}
