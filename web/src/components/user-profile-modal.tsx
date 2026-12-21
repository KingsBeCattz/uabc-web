"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Button, Card, Typography } from "@heroui/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BadgeCheck, FileText, GraduationCap, Link2, MapPin, MessageCircle, RefreshCw, UserCheck, UserPlus, UserRound, Users } from "lucide-react";
import { defaultAvatarFor } from "@/lib/default-avatar";
import { ImageLightbox, MediaGallery } from "@/components/media-attachments";
import { LevelBadge } from "@/components/level-badge";
import { FeedPostCard, type FeedPost } from "@/components/community-feed";
import { FeedProfilePreview } from "@/components/feed-profile-preview";
import { FeedMarkdown } from "@/components/feed-markdown";
import type { ProfileSuggestion } from "@/components/profile-wall";
import { isProfileAccent } from "@/lib/profile-accents";
import { showsStaffBadge, technicalStaffLabel } from "@/lib/staff";

type Profile = {
  id: string;
  name: string;
  handle: string | null;
  bio: string | null;
  website: string | null;
  favorite_color?: string | null;
  xp?: number;
  has_avatar: number;
  has_banner: number;
  campus: string | null;
  career: string | null;
  role?: string;
};

type ActivityReply = { id: string; created_at: string; post: FeedPost };
type ActivityMedia = { id: string; filename: string; mime: string; size: number };
type FriendTile = { id: string; name: string; avatar_id: string | null };

type ProfileTab = "posts" | "replies" | "media";

const profileTabs: { id: ProfileTab; label: string }[] = [
  { id: "posts", label: "Posts" },
  { id: "replies", label: "Respuestas" },
  { id: "media", label: "Media" },
];

/** Full-page public profile inside the dashboard content area (not a modal). */
export function PublicProfilePage({
  userId,
  viewerId,
  viewerRole,
  viewerUsername,
  viewerHasAvatar,
  onBack,
  onMessage,
  onOpenFullProfile,
}: {
  userId: string;
  viewerId: string;
  viewerRole?: string;
  viewerUsername: string;
  viewerHasAvatar: boolean;
  onBack: () => void;
  onMessage: (userId: string) => void;
  onOpenFullProfile: (userId: string) => void;
}) {
  const reducedMotion = useReducedMotion();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tab, setTab] = useState<ProfileTab>("posts");
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [replies, setReplies] = useState<ActivityReply[]>([]);
  const [media, setMedia] = useState<ActivityMedia[]>([]);
  const [friends, setFriends] = useState<FriendTile[]>([]);
  const [suggestions, setSuggestions] = useState<ProfileSuggestion[]>([]);
  const [stats, setStats] = useState({ replies: 0, reviews: 0, likesReceived: 0 });
  const [friendBusy, setFriendBusy] = useState(false);
  const [friendLabel, setFriendLabel] = useState("Agregar");
  const [friendshipId, setFriendshipId] = useState<string | null>(null);
  const [confirmUnfriend, setConfirmUnfriend] = useState(false);
  const [refreshingSuggestions, setRefreshingSuggestions] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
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

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setProfile(null);
    setTab("posts");
    setLoading(true);
    setConfirmUnfriend(false);
    void Promise.all([
      fetch(`/api/users/${encodeURIComponent(userId)}`, { cache: "no-store", signal: controller.signal }),
      fetch(`/api/users/${encodeURIComponent(userId)}/wall`, { cache: "no-store", signal: controller.signal }),
      fetch(`/api/users/${encodeURIComponent(userId)}/activity?tab=stats`, { cache: "no-store", signal: controller.signal }),
      fetch(`/api/users/${encodeURIComponent(userId)}/activity?tab=posts`, { cache: "no-store", signal: controller.signal }),
      fetch(`/api/users/${encodeURIComponent(userId)}/activity?tab=media`, { cache: "no-store", signal: controller.signal }),
      fetch("/api/friends/suggestions?limit=5", { cache: "no-store", signal: controller.signal }),
    ]).then(async ([profileRes, wallRes, statsRes, postsRes, mediaRes, suggestionsRes]) => {
      const profileJson = await profileRes.json();
      if (!profileRes.ok) throw new Error(profileJson.error ?? "No pudimos cargar el perfil.");
      setProfile(profileJson.profile);

      if (wallRes.ok) {
        const wall = await wallRes.json() as {
          friendship?: { id: string; status: string; requester_id: string } | null;
          friends?: FriendTile[];
        };
        const friendship = wall.friendship;
        setFriends((wall.friends ?? []).slice(0, 9));
        if (!friendship) { setFriendLabel("Agregar"); setFriendshipId(null); }
        else if (friendship.status === "accepted") { setFriendLabel("Amigos"); setFriendshipId(friendship.id); }
        else { setFriendLabel(friendship.requester_id === viewerId ? "Solicitud enviada" : "Pendiente"); setFriendshipId(friendship.id); }
      }

      if (statsRes.ok) {
        const data = await statsRes.json() as { stats?: { replies: number; reviews: number; likesReceived: number } };
        setStats(data.stats ?? { replies: 0, reviews: 0, likesReceived: 0 });
      }
      if (postsRes.ok) {
        const data = await postsRes.json() as { posts?: FeedPost[] };
        setPosts(data.posts ?? []);
      }
      if (mediaRes.ok) {
        const data = await mediaRes.json() as { media?: ActivityMedia[] };
        setMedia(data.media ?? []);
      }
      if (suggestionsRes.ok) {
        const data = await suggestionsRes.json() as { suggestions?: ProfileSuggestion[] };
        setSuggestions((data.suggestions ?? []).filter((person) => person.id !== userId).slice(0, 5));
      }
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "No pudimos cargar el perfil.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [userId, viewerId]);

  useEffect(() => {
    if (tab !== "replies") return;
    const controller = new AbortController();
    setLoading(true);
    void fetch(`/api/users/${encodeURIComponent(userId)}/activity?tab=replies`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "No pudimos cargar las respuestas.");
        setReplies(result.replies ?? []);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "No pudimos cargar las respuestas.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [userId, tab]);

  async function refreshSuggestions() {
    if (refreshingSuggestions) return;
    setRefreshingSuggestions(true);
    try {
      await loadSuggestions([userId, ...suggestions.map((person) => person.id)]);
    } finally {
      setRefreshingSuggestions(false);
    }
  }

  async function requestFriendship() {
    if (friendBusy || friendLabel !== "Agregar") return;
    setFriendBusy(true);
    try {
      const response = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(result?.error ?? "No pudimos enviar la solicitud.");
      }
      setFriendLabel("Solicitud enviada");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos enviar la solicitud.");
    } finally {
      setFriendBusy(false);
    }
  }

  async function removeFriendship() {
    if (!friendshipId || friendBusy) return;
    setFriendBusy(true);
    try {
      const response = await fetch(`/api/friends/${encodeURIComponent(friendshipId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unfriend" }),
      });
      if (!response.ok) throw new Error("No pudimos eliminar la amistad.");
      setFriendLabel("Agregar");
      setFriendshipId(null);
      setConfirmUnfriend(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos eliminar la amistad.");
    } finally {
      setFriendBusy(false);
    }
  }

  async function sendRequest(targetId: string) {
    const response = await fetch("/api/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: targetId }),
    }).catch(() => null);
    if (!response?.ok) return;
    setSuggestions((current) => current.filter((item) => item.id !== targetId));
  }

  function updatePost(id: string, changes: Partial<FeedPost>) {
    setPosts((current) => {
      const next = current.map((post) => {
        if (post.id === id) return { ...post, ...changes };
        if (changes.pinned === 1 && post.user_id === viewerId) return { ...post, pinned: 0 };
        return post;
      });
      if (changes.pinned === 1) return [...next].sort((a, b) => Number(b.pinned ?? 0) - Number(a.pinned ?? 0));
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
    if (targetId === viewerId) { onBack(); return; }
    setProfileSelection({ userId: targetId, anchor });
  }

  const images = media.filter((item) => item.mime.startsWith("image/"));
  const files = media.filter((item) => !item.mime.startsWith("image/"));
  const website = profile?.website?.trim() || "";

  const accent = isProfileAccent(profile?.favorite_color) ? profile!.favorite_color!.toLowerCase() : undefined;
  return <div className="profile-wall public-profile-page" style={accent ? { ["--profile-accent" as string]: accent } : undefined}>
    {error ? <p className="profile-wall-empty" role="alert">{error}</p> : !profile ? <div className="profile-wall-loading" aria-busy="true" aria-label="Cargando perfil" /> : <>
      <button
        type="button"
        className="profile-wall-banner"
        data-empty={!profile.has_banner || undefined}
        style={profile.has_banner ? { backgroundImage: `url("/api/auth/banner?user=${encodeURIComponent(profile.id)}")` } : undefined}
        aria-label={profile.has_banner ? "Ver banner" : undefined}
        disabled={!profile.has_banner}
        onClick={() => {
          if (profile.has_banner) setLightbox({ src: `/api/auth/banner?user=${encodeURIComponent(profile.id)}`, alt: "Banner" });
        }}
      />
      <div className="profile-wall-grid">
        <aside className="profile-wall-sidebar">
          <button
            type="button"
            className="profile-wall-pfp-button"
            aria-label={profile.has_avatar ? "Ver foto de perfil" : "Foto de perfil"}
            disabled={!profile.has_avatar}
            onClick={() => {
              if (profile.has_avatar) setLightbox({ src: `/api/auth/avatar?user=${encodeURIComponent(profile.id)}`, alt: profile.name });
            }}
          >
            {profile.has_avatar
              ? <img className="profile-wall-pfp" src={`/api/auth/avatar?user=${encodeURIComponent(profile.id)}`} alt="" width={188} height={188} decoding="async" />
              : <span className="profile-wall-pfp is-empty" aria-hidden="true"><UserRound size={48} /></span>}
          </button>
          <div className="profile-wall-identity">
            <div className="profile-wall-name-row">
              <strong className="profile-wall-name">{profile.name}</strong>
              <LevelBadge xp={profile.xp ?? 0} />
            </div>
            {profile.handle && <span className="profile-wall-handle">@{profile.handle}</span>}
            {profile.bio && <p className="profile-wall-bio"><FeedMarkdown body={profile.bio} onOpenProfile={openPerson} /></p>}
            <ul className="profile-wall-meta">
              {profile.campus && <li><MapPin size={15} aria-hidden="true" /><span>{profile.campus}</span></li>}
              {profile.career && <li><GraduationCap size={15} aria-hidden="true" /><span>{profile.career}</span></li>}
              {showsStaffBadge(profile.role) && <li className="profile-wall-staff"><BadgeCheck size={15} aria-hidden="true" /><span>{technicalStaffLabel}</span></li>}
              {website && <li><Link2 size={15} aria-hidden="true" /><a href={website} target="_blank" rel="noopener noreferrer">{website.replace(/^https?:\/\//i, "")}</a></li>}
            </ul>
          </div>
          {profile.id !== viewerId && <div className="profile-wall-friend-manage">
            {friendLabel === "Amigos"
              ? <Button variant="outline" size="sm" isDisabled={friendBusy} onPress={() => setConfirmUnfriend(true)}><UserCheck size={14} />Amigos</Button>
              : <Button variant="outline" size="sm" isDisabled={friendBusy || friendLabel !== "Agregar"} onPress={() => void requestFriendship()}><UserPlus size={14} />{friendLabel}</Button>}
            <Button variant="outline" size="sm" onPress={() => onMessage(profile.id)}><MessageCircle size={14} />Mensaje</Button>
          </div>}
          <div className="profile-wall-friends-block">
            <div className="profile-wall-panel-head">
              <span className="profile-wall-friends-label">Amigos</span>
              <span className="profile-wall-friends-count">{friends.length}</span>
            </div>
            {friends.length ? <div className="profile-wall-friends-grid" aria-label="Amigos">
              {friends.map((friend) => <button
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
            </div> : <p className="profile-wall-empty">Sin amigos visibles.</p>}
          </div>
        </aside>

        <section className="profile-wall-main" aria-label={`Perfil de ${profile.name}`}>
          <div className="profile-wall-stats">
            <div><span>Interacciones</span><strong>{posts.length + stats.replies}</strong></div>
            <div><span>Reseñas</span><strong>{stats.reviews}</strong></div>
            <div><span>Amigos</span><strong>{friends.length}</strong></div>
            <div><span>Likes recibidos</span><strong>{stats.likesReceived}</strong></div>
          </div>
          <nav className="profile-wall-tabs" aria-label="Actividad" role="tablist">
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
                  username={viewerUsername}
                  hasAvatar={viewerHasAvatar}
                  viewerId={viewerId}
                  viewerRole={viewerRole}
                  onUpdate={updatePost}
                  onRemove={removePost}
                  onOpenProfile={openPerson}
                />)}
              </div> : <div className="profile-wall-empty-card"><Users size={22} /><strong>Sin posts</strong><span>Esta persona aún no ha publicado.</span></div>)}

              {tab === "replies" && (loading ? <div className="profile-wall-tab-loading" aria-busy="true" aria-label="Cargando respuestas" /> : replies.length ? <div className="profile-wall-feed">
                {replies.map((reply) => <FeedPostCard
                  key={reply.id}
                  post={reply.post}
                  username={viewerUsername}
                  hasAvatar={viewerHasAvatar}
                  viewerId={viewerId}
                  viewerRole={viewerRole}
                  startOpen
                  onUpdate={updatePost}
                  onRemove={removePost}
                  onOpenProfile={openPerson}
                />)}
              </div> : <div className="profile-wall-empty-card"><Users size={22} /><strong>Sin respuestas</strong><span>No hay comentarios públicos todavía.</span></div>)}

              {tab === "media" && (loading ? <div className="profile-wall-tab-loading" aria-busy="true" aria-label="Cargando media" /> : media.length ? <div className="profile-wall-media">
                {images.length > 0 && <MediaGallery json={JSON.stringify(images.map(({ id, filename, mime, size }) => ({ id, filename, mime, size })))} />}
                {files.length > 0 && <div className="profile-wall-media-files">{files.map((file) => <a key={file.id} href={`/api/media/${encodeURIComponent(file.id)}`} download={file.filename}>
                  <FileText size={17} /><span>{file.filename}</span><small>{(file.size / 1024).toFixed(0)} KB</small>
                </a>)}</div>}
              </div> : <div className="profile-wall-empty-card"><Users size={22} /><strong>Sin media</strong><span>No hay fotos ni archivos todavía.</span></div>)}
            </motion.div>
          </AnimatePresence>
        </section>

        <aside className="profile-wall-suggestions">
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
    </>}

    {confirmUnfriend && createPortal(<div className="profile-confirm-overlay" role="presentation" onClick={() => setConfirmUnfriend(false)}>
      <div className="profile-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="unfriend-title" onClick={(event) => event.stopPropagation()}>
        <strong id="unfriend-title">¿Quitar de amigos?</strong>
        <p>¿Quieres quitar a {profile?.name ?? "esta persona"} de tus amigos?</p>
        <div className="profile-confirm-actions">
          <Button variant="outline" size="sm" onPress={() => setConfirmUnfriend(false)}>No</Button>
          <Button variant="primary" size="sm" isDisabled={friendBusy} onPress={() => void removeFriendship()}>Sí, quitar</Button>
        </div>
      </div>
    </div>, document.body)}

    {lightbox && <ImageLightbox src={lightbox.src} alt={lightbox.alt} onClose={() => setLightbox(null)} />}
    <FeedProfilePreview
      userId={profileSelection?.userId ?? null}
      anchor={profileSelection?.anchor ?? null}
      viewerId={viewerId}
      onClose={() => setProfileSelection(null)}
      onMessage={(id) => { setProfileSelection(null); onMessage(id); }}
      onOpenFullProfile={(id) => { setProfileSelection(null); onOpenFullProfile(id); }}
    />
  </div>;
}
