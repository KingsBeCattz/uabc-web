"use client";

import { useEffect, useState } from "react";
import { Avatar, Button, Card, Typography } from "@heroui/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, FileText, GraduationCap, MapPin, MessageCircle, UserMinus, UserPlus, UserRound, Users } from "lucide-react";
import { defaultAvatarFor } from "@/lib/default-avatar";
import { MediaGallery } from "@/components/media-attachments";
import { LevelBadge } from "@/components/level-badge";
import { FeedPostCard, type FeedPost } from "@/components/community-feed";
import { FeedProfilePreview } from "@/components/feed-profile-preview";

type Profile = {
  id: string;
  name: string;
  handle: string | null;
  bio: string | null;
  has_avatar: number;
  has_banner: number;
  campus: string | null;
  career: string | null;
  xp?: number;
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
  viewerUsername,
  viewerHasAvatar,
  onBack,
  onMessage,
  onOpenFullProfile,
}: {
  userId: string;
  viewerId: string;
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
  const [stats, setStats] = useState({ replies: 0, reviews: 0, likesReceived: 0 });
  const [friendBusy, setFriendBusy] = useState(false);
  const [friendLabel, setFriendLabel] = useState("Agregar");
  const [friendshipId, setFriendshipId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [replyFocusToken, setReplyFocusToken] = useState(0);
  const [profileSelection, setProfileSelection] = useState<{ userId: string; anchor: HTMLElement } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setProfile(null);
    setTab("posts");
    setLoading(true);
    void Promise.all([
      fetch(`/api/users/${encodeURIComponent(userId)}`, { cache: "no-store", signal: controller.signal }),
      fetch(`/api/users/${encodeURIComponent(userId)}/wall`, { cache: "no-store", signal: controller.signal }),
      fetch(`/api/users/${encodeURIComponent(userId)}/activity?tab=stats`, { cache: "no-store", signal: controller.signal }),
      fetch(`/api/users/${encodeURIComponent(userId)}/activity?tab=posts`, { cache: "no-store", signal: controller.signal }),
      fetch(`/api/users/${encodeURIComponent(userId)}/activity?tab=media`, { cache: "no-store", signal: controller.signal }),
    ]).then(async ([profileRes, wallRes, statsRes, postsRes, mediaRes]) => {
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
        else if (friendship.status === "accepted") { setFriendLabel("Eliminar amigo"); setFriendshipId(friendship.id); }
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
        setReplyFocusToken(Date.now());
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "No pudimos cargar las respuestas.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [userId, tab]);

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
    if (!friendshipId || friendBusy || friendLabel !== "Eliminar amigo") return;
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
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos eliminar la amistad.");
    } finally {
      setFriendBusy(false);
    }
  }

  function updatePost(id: string, changes: Partial<FeedPost>) {
    setPosts((current) => current.map((post) => post.id === id ? { ...post, ...changes } : post));
    setReplies((current) => current.map((reply) => reply.post.id === id ? { ...reply, post: { ...reply.post, ...changes } } : reply));
  }

  function openPerson(targetId: string, anchor: HTMLElement) {
    if (targetId === userId) return;
    if (targetId === viewerId) { onBack(); return; }
    setProfileSelection({ userId: targetId, anchor });
  }

  const images = media.filter((item) => item.mime.startsWith("image/"));
  const files = media.filter((item) => !item.mime.startsWith("image/"));

  return <div className="profile-wall public-profile-page">
    <button type="button" className="public-profile-back" onClick={onBack}>
      <ArrowLeft size={18} />Volver
    </button>

    {error ? <p className="profile-wall-empty" role="alert">{error}</p> : !profile ? <p className="profile-wall-empty" role="status">Cargando perfil…</p> : <>
      <div
        className="profile-wall-banner"
        data-empty={!profile.has_banner || undefined}
        style={profile.has_banner ? { backgroundImage: `url("/api/auth/banner?user=${encodeURIComponent(profile.id)}")` } : undefined}
        aria-hidden="true"
      />
      <div className="profile-wall-grid">
        <aside className="profile-wall-sidebar">
          <Avatar className="profile-wall-pfp">
            <Avatar.Image src={profile.has_avatar ? `/api/auth/avatar?user=${encodeURIComponent(profile.id)}` : defaultAvatarFor(profile.name)} alt="" />
            <Avatar.Fallback><UserRound size={48} /></Avatar.Fallback>
          </Avatar>
          <div className="profile-wall-identity">
            <strong className="profile-wall-name">{profile.name}</strong>
            {typeof profile.xp === "number" && <LevelBadge xp={profile.xp} />}
            {profile.handle && <span className="profile-wall-handle">@{profile.handle}</span>}
            {profile.bio && <p className="profile-wall-bio">{profile.bio}</p>}
            <ul className="profile-wall-meta">
              {profile.campus && <li><MapPin size={15} aria-hidden="true" /><span>{profile.campus}</span></li>}
              {profile.career && <li><GraduationCap size={15} aria-hidden="true" /><span>{profile.career}</span></li>}
            </ul>
          </div>
          {profile.id !== viewerId && <div className="profile-wall-friend-manage">
            {friendLabel === "Eliminar amigo"
              ? <Button variant="outline" size="sm" isDisabled={friendBusy} onPress={() => void removeFriendship()}><UserMinus size={14} />Eliminar amigo</Button>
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
                layoutId="public-profile-tab-active"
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
              {tab === "posts" && (loading ? <p className="profile-wall-empty">Cargando posts…</p> : posts.length ? <div className="profile-wall-feed">
                {posts.map((post) => <FeedPostCard
                  key={post.id}
                  post={post}
                  username={viewerUsername}
                  hasAvatar={viewerHasAvatar}
                  onUpdate={updatePost}
                  onOpenProfile={openPerson}
                />)}
              </div> : <div className="profile-wall-empty-card"><Users size={22} /><strong>Sin posts</strong><span>Esta persona aún no ha publicado.</span></div>)}

              {tab === "replies" && (loading ? <p className="profile-wall-empty">Cargando respuestas…</p> : replies.length ? <div className="profile-wall-feed">
                {replies.map((reply) => <FeedPostCard
                  key={reply.id}
                  post={reply.post}
                  username={viewerUsername}
                  hasAvatar={viewerHasAvatar}
                  startOpen
                  focus={{ postId: reply.post.id, commentId: reply.id, token: replyFocusToken }}
                  onUpdate={updatePost}
                  onOpenProfile={openPerson}
                />)}
              </div> : <div className="profile-wall-empty-card"><Users size={22} /><strong>Sin respuestas</strong><span>No hay comentarios públicos todavía.</span></div>)}

              {tab === "media" && (loading ? <p className="profile-wall-empty">Cargando media…</p> : media.length ? <div className="profile-wall-media">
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
            <Typography type="h3">Perfil</Typography>
            <p className="profile-wall-empty">Estás viendo el perfil de {profile.handle ? `@${profile.handle}` : profile.name}.</p>
          </Card>
        </aside>
      </div>
    </>}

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
