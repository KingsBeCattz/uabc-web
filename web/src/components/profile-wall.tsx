"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button, Card, Typography } from "@heroui/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BadgeCheck, Check, FileText, GraduationCap, Link2, MapPin, RefreshCw, UserPlus, UserRound, Users, Pencil, X } from "lucide-react";
import { defaultAvatarFor } from "@/lib/default-avatar";
import { ImageLightbox, MediaGallery } from "@/components/media-attachments";
import { LevelBadge } from "@/components/level-badge";
import { FeedProfilePreview } from "@/components/feed-profile-preview";
import { FeedMarkdown } from "@/components/feed-markdown";
import { FeedPostCard, type FeedPost } from "@/components/community-feed";
import { isProfileAccent } from "@/lib/profile-accents";
import { showsStaffBadge, technicalStaffLabel } from "@/lib/staff";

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
  xp: number;
};

type ActivityReply = {
  id: string;
  created_at: string;
  post: FeedPost;
};

type ActivityMedia = {
  id: string;
  filename: string;
  mime: string;
  size: number;
  post_id: string;
};

type ProfileTab = "posts" | "replies" | "media";

const profileTabs: { id: ProfileTab; label: string }[] = [
  { id: "posts", label: "Posts" },
  { id: "replies", label: "Respuestas" },
  { id: "media", label: "Media" },
];

export function ProfileWall({
  userId,
  account,
  username,
  hasAvatar,
  editing,
  onEdit,
  editForm,
  onOpenFullProfile,
  onMessage,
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
    website?: string | null;
    hasBanner: boolean;
    favoriteColor?: string | null;
    savedPlans: number;
    showCampus?: boolean;
    showCareer?: boolean;
    xp?: number;
    role?: string;
  };
  username: string;
  hasAvatar: boolean;
  editing: boolean;
  onEdit: () => void;
  editForm: ReactNode;
  onOpenFullProfile: (userId: string) => void;
  onMessage?: (userId: string) => void;
}) {
  const reducedMotion = useReducedMotion();
  const [tab, setTab] = useState<ProfileTab>("posts");
  const [friends, setFriends] = useState<ProfileFriend[]>([]);
  const [incoming, setIncoming] = useState<IncomingRequest[]>([]);
  const [suggestions, setSuggestions] = useState<ProfileSuggestion[]>([]);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [replies, setReplies] = useState<ActivityReply[]>([]);
  const [media, setMedia] = useState<ActivityMedia[]>([]);
  const [stats, setStats] = useState({ replies: 0, reviews: 0, likesReceived: 0 });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshingSuggestions, setRefreshingSuggestions] = useState(false);
  const [profileSelection, setProfileSelection] = useState<{ userId: string; anchor: HTMLElement } | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);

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
        const data = await postsRes.json() as { posts?: FeedPost[] };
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

  async function loadActivity(nextTab: ProfileTab) {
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

  function updatePost(id: string, changes: Partial<FeedPost>) {
    setPosts((current) => {
      const next = current.map((post) => {
        if (post.id === id) return { ...post, ...changes };
        if (changes.pinned === 1) return { ...post, pinned: 0 };
        return post;
      });
      if (changes.pinned === 1) {
        return [...next].sort((a, b) => Number(b.pinned ?? 0) - Number(a.pinned ?? 0));
      }
      return next;
    });
    setReplies((current) => current.map((reply) => reply.post.id === id ? { ...reply, post: { ...reply.post, ...changes } } : reply));
  }

  function removePost(id: string) {
    setPosts((current) => current.filter((post) => post.id !== id));
    setReplies((current) => current.filter((reply) => reply.post.id !== id));
  }

  function openPerson(targetId: string, anchor: HTMLElement) {
    if (targetId === userId) return;
    setProfileSelection({ userId: targetId, anchor });
  }

  const showCampus = account.showCampus !== false && account.campus;
  const showCareer = account.showCareer !== false && account.career;
  const website = account.website?.trim() || "";
  const images = media.filter((item) => item.mime.startsWith("image/"));
  const files = media.filter((item) => !item.mime.startsWith("image/"));

  const accent = isProfileAccent(account.favoriteColor) ? account.favoriteColor.toLowerCase() : undefined;
  return <div className="profile-wall" style={accent ? { ["--profile-accent" as string]: accent } : undefined}>
    <button
      type="button"
      className="profile-wall-banner"
      data-empty={!account.hasBanner || undefined}
      style={account.hasBanner ? { backgroundImage: 'url("/api/auth/banner")' } : undefined}
      aria-label={account.hasBanner ? "Ver banner" : undefined}
      disabled={!account.hasBanner}
      onClick={() => { if (account.hasBanner) setLightbox({ src: "/api/auth/banner", alt: "Banner" }); }}
    />

    <div className="profile-wall-grid">
      <aside className="profile-wall-sidebar">
        <button
          type="button"
          className="profile-wall-pfp-button"
          aria-label={hasAvatar ? "Ver foto de perfil" : "Foto de perfil"}
          disabled={!hasAvatar}
          onClick={() => { if (hasAvatar) setLightbox({ src: "/api/auth/avatar", alt: account.name }); }}
        >
          {hasAvatar
            ? <img className="profile-wall-pfp" src="/api/auth/avatar" alt="" width={188} height={188} decoding="async" />
            : <span className="profile-wall-pfp is-empty" aria-hidden="true"><UserRound size={48} /></span>}
        </button>
        <div className="profile-wall-identity">
          <div className="profile-wall-name-row">
            <strong className="profile-wall-name">{account.name}</strong>
            <LevelBadge xp={account.xp ?? 0} />
          </div>
          <span className="profile-wall-handle">@{username}</span>
          {account.bio && <p className="profile-wall-bio"><FeedMarkdown body={account.bio} onOpenProfile={openPerson} /></p>}
          <ul className="profile-wall-meta">
            {showCampus && <li><MapPin size={15} aria-hidden="true" /><span>{account.campus}</span></li>}
            {showCareer && <li><GraduationCap size={15} aria-hidden="true" /><span>{account.career}</span></li>}
            {showsStaffBadge(account.role) && <li className="profile-wall-staff"><BadgeCheck size={15} aria-hidden="true" /><span>{technicalStaffLabel}</span></li>}
            {website && <li><Link2 size={15} aria-hidden="true" /><a href={website} target="_blank" rel="noopener noreferrer">{website.replace(/^https?:\/\//i, "")}</a></li>}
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
              aria-label={`Ver perfil de ${friend.name}`}
              onClick={(event) => openPerson(friend.id, event.currentTarget)}
            >
              <img
                className="profile-wall-friend-photo"
                src={friend.avatar_id ? `/api/auth/avatar?user=${encodeURIComponent(friend.avatar_id)}` : defaultAvatarFor(friend.name)}
                alt=""
                width={72}
                height={72}
                loading="lazy"
                decoding="async"
              />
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
        <nav className="profile-wall-tabs" aria-label="Secciones del perfil" role="tablist">
          {profileTabs.map(({ id, label }) => <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
            {tab === id && <motion.span
              layoutId="profile-wall-tab-active"
              className="profile-wall-tab-active"
              transition={{ duration: reducedMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
            />}
          </button>)}
        </nav>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            className="profile-wall-tab-panel"
            initial={reducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {tab === "posts" && (loading ? <div className="profile-wall-tab-loading" aria-busy="true" aria-label="Cargando posts" /> : posts.length ? <div className="profile-wall-feed">
              {posts.map((post) => <FeedPostCard
                key={post.id}
                post={post}
                username={username}
                hasAvatar={hasAvatar}
                viewerId={userId}
                viewerRole={account.role}
                onUpdate={updatePost}
                onRemove={removePost}
                onOpenProfile={openPerson}
              />)}
            </div> : <div className="profile-wall-empty-card"><Users size={22} /><strong>Sin posts todavía</strong><span>Lo que publiques en el feed aparecerá aquí.</span></div>)}

            {tab === "replies" && (loading ? <div className="profile-wall-tab-loading" aria-busy="true" aria-label="Cargando respuestas" /> : replies.length ? <div className="profile-wall-feed">
              {replies.map((reply) => <FeedPostCard
                key={reply.id}
                post={reply.post}
                username={username}
                hasAvatar={hasAvatar}
                viewerId={userId}
                viewerRole={account.role}
                startOpen
                onUpdate={updatePost}
                onRemove={removePost}
                onOpenProfile={openPerson}
              />)}
            </div> : <div className="profile-wall-empty-card"><Users size={22} /><strong>Sin respuestas</strong><span>Tus comentarios del feed se listan aquí.</span></div>)}

            {tab === "media" && (loading ? <div className="profile-wall-tab-loading" aria-busy="true" aria-label="Cargando media" /> : media.length ? <div className="profile-wall-media">
              {images.length > 0 && <MediaGallery json={JSON.stringify(images.map(({ id, filename, mime, size }) => ({ id, filename, mime, size })))} />}
              {files.length > 0 && <div className="profile-wall-media-files">{files.map((file) => <a key={file.id} href={`/api/media/${encodeURIComponent(file.id)}`} download={file.filename}>
                <FileText size={17} /><span>{file.filename}</span><small>{(file.size / 1024).toFixed(0)} KB</small>
              </a>)}</div>}
            </div> : <div className="profile-wall-empty-card"><Users size={22} /><strong>Sin media</strong><span>Fotos, videos y archivos que compartas aparecerán aquí.</span></div>)}
          </motion.div>
        </AnimatePresence>
      </section>

      <aside className="profile-wall-suggestions">
        {incoming.length > 0 && <Card className="dashboard-info-card profile-wall-panel">
          <Typography type="h3">Solicitudes</Typography>
          <ul className="profile-wall-suggestion-list">{incoming.map((request) => <li key={request.friendship_id} className="profile-wall-suggestion">
            <button type="button" className="profile-wall-suggestion-pfp-button" aria-label={`Ver perfil de ${request.name}`} onClick={(event) => openPerson(request.id, event.currentTarget)}>
              <img
                className="profile-wall-suggestion-pfp"
                src={request.avatar_id ? `/api/auth/avatar?user=${encodeURIComponent(request.avatar_id)}` : defaultAvatarFor(request.name)}
                alt=""
                width={48}
                height={48}
                loading="lazy"
                decoding="async"
              />
            </button>
            <div className="profile-wall-suggestion-body">
              <button type="button" className="profile-wall-suggestion-head" onClick={(event) => openPerson(request.id, event.currentTarget)}>
                <strong title={request.name}>{request.name}</strong>
                <LevelBadge xp={request.xp ?? 0} />
              </button>
              <div className="profile-wall-request-actions">
                <Button size="sm" variant="primary" aria-label={`Aceptar solicitud de ${request.name}`} onPress={() => void respondRequest(request.friendship_id, "accept")}><Check size={14} />Aceptar</Button>
                <Button size="sm" variant="outline" aria-label={`Rechazar solicitud de ${request.name}`} onPress={() => void respondRequest(request.friendship_id, "decline")}><X size={14} /></Button>
              </div>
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
            <button type="button" className="profile-wall-suggestion-pfp-button" aria-label={`Ver perfil de ${person.name}`} onClick={(event) => openPerson(person.id, event.currentTarget)}>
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
              <button type="button" className="profile-wall-suggestion-head" onClick={(event) => openPerson(person.id, event.currentTarget)}>
                <strong title={person.name}>{person.name}</strong>
                <LevelBadge xp={person.xp ?? 0} />
              </button>
              <Button size="sm" variant="outline" className="profile-wall-suggestion-add" onPress={() => void sendRequest(person.id)}><UserPlus size={14} />Agregar</Button>
            </div>
          </li>)}</ul> : <p className="profile-wall-empty">No hay sugerencias por ahora.</p>}
        </Card>
      </aside>
    </div>

    {editForm}
    {lightbox && <ImageLightbox src={lightbox.src} alt={lightbox.alt} onClose={() => setLightbox(null)} />}
    <FeedProfilePreview
      userId={profileSelection?.userId ?? null}
      anchor={profileSelection?.anchor ?? null}
      viewerId={userId}
      onClose={() => setProfileSelection(null)}
      onMessage={(id) => {
        setProfileSelection(null);
        if (onMessage) onMessage(id);
        else setMessage("Abre Mensajes desde el feed para escribirle.");
      }}
      onOpenFullProfile={(id) => {
        setProfileSelection(null);
        onOpenFullProfile(id);
      }}
    />
    {message && <p role="status" className="dashboard-form-message">{message}</p>}
  </div>;
}
