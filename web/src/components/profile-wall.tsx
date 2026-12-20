"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Avatar, Button, Card, Typography } from "@heroui/react";
import { BarChart3, Check, FileText, Heart, MapPin, GraduationCap, MessageCircle, RefreshCw, UserPlus, UserRound, Users, Pencil, X } from "lucide-react";
import { defaultAvatarFor } from "@/lib/default-avatar";
import { MediaGallery } from "@/components/media-attachments";
import { LevelBadge } from "@/components/level-badge";
import { FeedProfilePreview } from "@/components/feed-profile-preview";
import { UserProfileModal } from "@/components/user-profile-modal";

export type ProfileFriend = {
  id: string;
  name: string;
  username: string | null;
  avatar_id: string | null;
  friendship_id: string;
  xp: number;
};

export type ProfileSuggestion = {
  id: string;
  name: string;
  username: string | null;
  avatar_id: string | null;
  campus: string | null;
  faculty: string | null;
  xp: number;
};

type IncomingRequest = {
  id: string;
  friendship_id: string;
  requester_id: string;
  name: string;
  username: string | null;
  avatar_id: string | null;
  created_at: string;
};

type ActivityPost = {
  id: string;
  body: string;
  created_at: string;
  media_json: string;
  likes: number;
  comments: number;
  views: number;
  author?: string;
  handle?: string | null;
  avatar_id?: string | null;
  author_xp?: number;
};

type ActivityReply = {
  id: string;
  post_id: string;
  body: string;
  created_at: string;
  media_json: string;
  post_preview: string;
  post_body: string;
  post_media_json: string;
  post_created_at: string;
  post_author: string;
  post_handle: string | null;
  post_avatar_id: string | null;
  post_author_xp: number;
  post_likes: number;
  post_comments: number;
  post_views: number;
};

type ActivityMedia = {
  id: string;
  filename: string;
  mime: string;
  size: number;
  post_id: string;
};

function timeAgo(value: string) {
  const stamp = new Date(value.includes("T") ? value : `${value.replace(" ", "T")}Z`).getTime();
  const minutes = Math.max(0, Math.floor((Date.now() - stamp) / 60_000));
  if (!Number.isFinite(minutes)) return "";
  if (minutes < 1) return "ahora";
  if (minutes < 60) return `hace ${minutes} min`;
  if (minutes < 1440) return `hace ${Math.floor(minutes / 60)} h`;
  const days = Math.floor(minutes / 1440);
  return `hace ${days} ${days === 1 ? "día" : "días"}`;
}

function PersonAvatar({ name, avatarId, size = "sm" }: { name: string; avatarId: string | null; size?: "sm" | "md" }) {
  return <Avatar size={size} className="profile-wall-avatar">
    <Avatar.Image src={avatarId ? `/api/auth/avatar?user=${encodeURIComponent(avatarId)}` : defaultAvatarFor(name)} alt="" />
    <Avatar.Fallback><UserRound size={size === "md" ? 20 : 16} /></Avatar.Fallback>
  </Avatar>;
}

export function ProfileWall({
  userId,
  account,
  username,
  hasAvatar,
  editing,
  onEdit,
  editForm,
}: {
  userId: string;
  account: {
    id: string;
    name: string;
    bio: string | null;
    campus: string | null;
    faculty: string | null;
    career: string | null;
    birthDate: string | null;
    hasBanner: boolean;
    savedPlans: number;
    showCampus?: boolean;
    showCareer?: boolean;
  };
  username: string;
  hasAvatar: boolean;
  editing: boolean;
  onEdit: () => void;
  editForm: ReactNode;
}) {
  const [tab, setTab] = useState<"posts" | "replies" | "media">("posts");
  const [friends, setFriends] = useState<ProfileFriend[]>([]);
  const [incoming, setIncoming] = useState<IncomingRequest[]>([]);
  const [suggestions, setSuggestions] = useState<ProfileSuggestion[]>([]);
  const [posts, setPosts] = useState<ActivityPost[]>([]);
  const [replies, setReplies] = useState<ActivityReply[]>([]);
  const [media, setMedia] = useState<ActivityMedia[]>([]);
  const [stats, setStats] = useState({ replies: 0, reviews: 0, likesReceived: 0 });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshingSuggestions, setRefreshingSuggestions] = useState(false);
  const [profileSelection, setProfileSelection] = useState<{ userId: string; anchor: HTMLElement } | null>(null);
  const [fullProfileId, setFullProfileId] = useState<string | null>(null);

  async function loadSuggestions(exclude: string[] = []) {
    const params = new URLSearchParams({ limit: "5" });
    exclude.forEach((id) => params.append("exclude", id));
    const response = await fetch(`/api/friends/suggestions?${params}`, { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json() as { suggestions?: ProfileSuggestion[] };
    setSuggestions((data.suggestions ?? []).slice(0, 5));
  }

  async function refreshSuggestions() {
    if (refreshingSuggestions) return;
    setRefreshingSuggestions(true);
    try {
      await loadSuggestions(suggestions.map((person) => person.id));
    } finally {
      setRefreshingSuggestions(false);
    }
  }

  async function loadSocial() {
    try {
      const [friendsRes, postsRes, mediaRes, statsRes] = await Promise.all([
        fetch("/api/friends", { cache: "no-store" }),
        fetch(`/api/users/${encodeURIComponent(userId)}/activity?tab=posts`, { cache: "no-store" }),
        fetch(`/api/users/${encodeURIComponent(userId)}/activity?tab=media`, { cache: "no-store" }),
        fetch(`/api/users/${encodeURIComponent(userId)}/activity?tab=stats`, { cache: "no-store" }),
      ]);
      if (friendsRes.ok) {
        const data = await friendsRes.json() as { friends?: ProfileFriend[]; incoming?: IncomingRequest[] };
        setFriends(data.friends ?? []);
        setIncoming(data.incoming ?? []);
      }
      await loadSuggestions();
      if (postsRes.ok) {
        const data = await postsRes.json() as { posts?: ActivityPost[] };
        setPosts(data.posts ?? []);
      }
      if (mediaRes.ok) {
        const data = await mediaRes.json() as { media?: ActivityMedia[] };
        setMedia(data.media ?? []);
      }
      if (statsRes.ok) {
        const data = await statsRes.json() as { stats?: { replies: number; reviews: number; likesReceived: number } };
        setStats(data.stats ?? { replies: 0, reviews: 0, likesReceived: 0 });
      }
    } catch {
      setMessage("No pudimos cargar tu perfil.");
    }
  }

  async function loadActivity(nextTab: typeof tab) {
    if (nextTab !== "replies") return;
    setLoading(true);
    try {
      const response = await fetch(`/api/users/${encodeURIComponent(userId)}/activity?tab=replies`, { cache: "no-store" });
      if (!response.ok) throw new Error("No pudimos cargar tu actividad.");
      const data = await response.json() as { replies?: ActivityReply[] };
      setReplies(data.replies ?? []);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "No pudimos cargar tu actividad.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadSocial().finally(() => setLoading(false)); }, [userId]);
  useEffect(() => { void loadActivity(tab); }, [userId, tab]);

  async function respondRequest(friendshipId: string, action: "accept" | "decline") {
    const response = await fetch(`/api/friends/${encodeURIComponent(friendshipId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    }).catch(() => null);
    if (!response?.ok) return;
    await loadSocial();
  }

  async function sendRequest(targetId: string) {
    const response = await fetch("/api/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: targetId }),
    }).catch(() => null);
    if (!response?.ok) {
      const result = await response?.json().catch(() => null) as { error?: string } | null;
      setMessage(result?.error ?? "No pudimos enviar la solicitud.");
      return;
    }
    setSuggestions((current) => current.filter((item) => item.id !== targetId));
    setMessage("Solicitud enviada.");
  }

  const showCampus = account.showCampus !== false && account.campus;
  const showCareer = account.showCareer !== false && account.career;
  const images = media.filter((item) => item.mime.startsWith("image/"));
  const files = media.filter((item) => !item.mime.startsWith("image/"));

  return <div className="profile-wall">
    <div className="profile-wall-banner" data-empty={!account.hasBanner || undefined} style={account.hasBanner ? { backgroundImage: 'url("/api/auth/banner")' } : undefined} aria-hidden="true" />

    {editing ? editForm : <div className="profile-wall-grid">
      <aside className="profile-wall-sidebar">
        <Avatar className="profile-wall-pfp">
          {hasAvatar && <Avatar.Image src="/api/auth/avatar" alt="" />}
          <Avatar.Fallback><UserRound size={48} /></Avatar.Fallback>
        </Avatar>
        <div className="profile-wall-identity">
          <strong className="profile-wall-name">{account.name}</strong>
          <span className="profile-wall-handle">@{username}</span>
          {account.bio && <p className="profile-wall-bio">{account.bio}</p>}
          <ul className="profile-wall-meta">
            {showCampus && <li><MapPin size={15} aria-hidden="true" /><span>{account.campus}</span></li>}
            {showCareer && <li><GraduationCap size={15} aria-hidden="true" /><span>{account.career}</span></li>}
          </ul>
        </div>
        <div className="profile-wall-friends-block">
          <div className="profile-wall-panel-head">
            <span className="profile-wall-friends-label">Amigos</span>
            <span className="profile-wall-friends-count">{friends.length}</span>
          </div>
          {friends.length ? <div className="profile-wall-friends-grid" aria-label="Amigos">
            {friends.slice(0, 9).map((friend) => <button
              type="button"
              key={friend.id}
              className="profile-wall-friend-tile"
              title={friend.name}
              onClick={(event) => setProfileSelection({ userId: friend.id, anchor: event.currentTarget })}
            >
              <PersonAvatar name={friend.name} avatarId={friend.avatar_id} />
              <span>{friend.name.split(" ")[0]}</span>
              <LevelBadge xp={friend.xp ?? 0} />
            </button>)}
          </div> : <p className="profile-wall-empty">Aún no tienes amigos. Envía solicitudes desde las sugerencias.</p>}
        </div>
      </aside>

      <section className="profile-wall-main" aria-label="Perfil">
        <div className="profile-wall-stats">
          <div><span>Interacciones</span><strong>{posts.length + stats.replies}</strong></div>
          <div><span>Reseñas</span><strong>{stats.reviews}</strong></div>
          <div><span>Amigos</span><strong>{friends.length}</strong></div>
          <div><span>Likes recibidos</span><strong>{stats.likesReceived}</strong></div>
          <Button variant="outline" size="sm" className="profile-wall-customize" onPress={onEdit}><Pencil size={15} />Editar perfil</Button>
        </div>
        <nav className="profile-wall-tabs" aria-label="Secciones del perfil">
          <button type="button" aria-pressed={tab === "posts"} onClick={() => setTab("posts")}>Posts</button>
          <button type="button" aria-pressed={tab === "replies"} onClick={() => setTab("replies")}>Respuestas</button>
          <button type="button" aria-pressed={tab === "media"} onClick={() => setTab("media")}>Media</button>
        </nav>

        {tab === "posts" && (loading ? <p className="profile-wall-empty">Cargando posts…</p> : posts.length ? posts.map((post) => <article key={post.id} className="profile-wall-feed-card">
          <PersonAvatar name={account.name} avatarId={hasAvatar ? userId : null} size="md" />
          <div className="feed-card-main">
            <header className="feed-card-head"><div className="feed-card-author"><strong>{account.name}</strong><LevelBadge xp={post.author_xp ?? 0} /><span className="feed-card-handle">@{username}</span><span>· {timeAgo(post.created_at)}</span></div></header>
            <p className="feed-card-body">{post.body}</p>
            <MediaGallery json={post.media_json} />
            <div className="feed-card-actions" aria-label="Interacciones de la publicación">
              <span className="feed-action"><Heart size={18} /><span>{post.likes}</span></span>
              <span className="feed-action"><MessageCircle size={18} /><span>{post.comments}</span></span>
              <span className="feed-views"><BarChart3 size={19} /><span>{post.views}</span></span>
            </div>
          </div>
        </article>) : <div className="profile-wall-empty-card"><Users size={22} /><strong>Sin posts todavía</strong><span>Lo que publiques en el feed aparecerá aquí.</span></div>)}

        {tab === "replies" && (loading ? <p className="profile-wall-empty">Cargando respuestas…</p> : replies.length ? replies.map((reply) => <div key={reply.id} className="profile-wall-reply-stack">
          <article className="profile-wall-feed-card">
            <PersonAvatar name={reply.post_author} avatarId={reply.post_avatar_id} size="md" />
            <div className="feed-card-main">
              <header className="feed-card-head"><div className="feed-card-author"><strong>{reply.post_author}</strong><LevelBadge xp={reply.post_author_xp ?? 0} />{reply.post_handle && <span className="feed-card-handle">@{reply.post_handle}</span>}<span>· {timeAgo(reply.post_created_at)}</span></div></header>
              <p className="feed-card-body">{reply.post_body}</p>
              <MediaGallery json={reply.post_media_json} />
              <div className="feed-card-actions" aria-label="Interacciones de la publicación">
                <span className="feed-action"><Heart size={18} /><span>{reply.post_likes}</span></span>
                <span className="feed-action"><MessageCircle size={18} /><span>{reply.post_comments}</span></span>
                <span className="feed-views"><BarChart3 size={19} /><span>{reply.post_views}</span></span>
              </div>
            </div>
          </article>
          <p className="profile-wall-reply-note">Tu respuesta · {timeAgo(reply.created_at)}</p>
          <article className="profile-wall-feed-card">
            <PersonAvatar name={account.name} avatarId={hasAvatar ? userId : null} size="md" />
            <div className="feed-card-main">
              <header className="feed-card-head"><div className="feed-card-author"><strong>{account.name}</strong><span className="feed-card-handle">@{username}</span><span>· {timeAgo(reply.created_at)}</span></div></header>
              <p className="feed-card-body">{reply.body}</p>
              <MediaGallery json={reply.media_json} />
            </div>
          </article>
        </div>) : <div className="profile-wall-empty-card"><Users size={22} /><strong>Sin respuestas</strong><span>Tus comentarios del feed se listan aquí.</span></div>)}

        {tab === "media" && (loading ? <p className="profile-wall-empty">Cargando media…</p> : media.length ? <div className="profile-wall-media">
          {images.length > 0 && <MediaGallery json={JSON.stringify(images.map(({ id, filename, mime, size }) => ({ id, filename, mime, size })))} />}
          {files.length > 0 && <div className="profile-wall-media-files">{files.map((file) => <a key={file.id} href={`/api/media/${encodeURIComponent(file.id)}`} download={file.filename}>
            <FileText size={17} /><span>{file.filename}</span><small>{(file.size / 1024).toFixed(0)} KB</small>
          </a>)}</div>}
        </div> : <div className="profile-wall-empty-card"><Users size={22} /><strong>Sin media</strong><span>Fotos, videos y archivos que compartas aparecerán aquí.</span></div>)}
      </section>

      <aside className="profile-wall-suggestions">
        {incoming.length > 0 && <Card className="dashboard-info-card profile-wall-panel">
          <Typography type="h3">Solicitudes</Typography>
          <ul className="profile-wall-friend-list">{incoming.map((request) => <li key={request.friendship_id}>
            <PersonAvatar name={request.name} avatarId={request.avatar_id} size="md" />
            <span><strong>{request.name}</strong>{request.username && <small>@{request.username}</small>}</span>
            <div className="profile-wall-request-actions">
              <Button size="sm" variant="primary" isIconOnly aria-label="Aceptar" onPress={() => void respondRequest(request.friendship_id, "accept")}><Check size={16} /></Button>
              <Button size="sm" variant="outline" isIconOnly aria-label="Rechazar" onPress={() => void respondRequest(request.friendship_id, "decline")}><X size={16} /></Button>
            </div>
          </li>)}</ul>
        </Card>}
        <Card className="dashboard-info-card profile-wall-panel">
          <div className="profile-wall-panel-head">
            <Typography type="h3">Sugerencias</Typography>
            <button type="button" className="profile-wall-refresh" aria-label="Actualizar sugerencias" title="Actualizar" disabled={refreshingSuggestions} onClick={() => void refreshSuggestions()}>
              <RefreshCw size={16} data-spin={refreshingSuggestions || undefined} />
            </button>
          </div>
          {suggestions.length ? <ul className="profile-wall-suggestion-list">{suggestions.slice(0, 5).map((person) => <li key={person.id} className="profile-wall-suggestion">
            <button type="button" className="profile-wall-suggestion-pfp-button" aria-label={`Ver mini perfil de ${person.name}`} onClick={(event) => setProfileSelection({ userId: person.id, anchor: event.currentTarget })}>
              <img
                className="profile-wall-suggestion-pfp"
                src={person.avatar_id ? `/api/auth/avatar?user=${encodeURIComponent(person.avatar_id)}` : defaultAvatarFor(person.name)}
                alt=""
                width={48}
                height={48}
                loading="lazy"
                decoding="async"
              />
            </button>
            <div className="profile-wall-suggestion-body">
              <button type="button" className="profile-wall-suggestion-head" onClick={(event) => setProfileSelection({ userId: person.id, anchor: event.currentTarget })}>
                <strong title={person.name}>{person.name}</strong>
                <LevelBadge xp={person.xp ?? 0} />
              </button>
              <Button size="sm" variant="outline" className="profile-wall-suggestion-add" onPress={() => void sendRequest(person.id)}><UserPlus size={14} />Agregar</Button>
            </div>
          </li>)}</ul> : <p className="profile-wall-empty">No hay sugerencias por ahora.</p>}
        </Card>
      </aside>
    </div>}

    <FeedProfilePreview
      userId={profileSelection?.userId ?? null}
      anchor={profileSelection?.anchor ?? null}
      viewerId={userId}
      onClose={() => setProfileSelection(null)}
      onMessage={() => setMessage("Abre Mensajes desde el feed para escribirle.")}
      onOpenFullProfile={setFullProfileId}
    />
    <UserProfileModal userId={fullProfileId} viewerId={userId} onClose={() => setFullProfileId(null)} onMessage={() => setMessage("Abre Mensajes desde el feed para escribirle.")} />
    {message && <p role="status" className="dashboard-form-message">{message}</p>}
  </div>;
}
