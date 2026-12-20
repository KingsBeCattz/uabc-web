"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Avatar, Button } from "@heroui/react";
import { ArrowLeft, MapPin, GraduationCap, MessageCircle, UserMinus, UserPlus, UserRound, X } from "lucide-react";
import { defaultAvatarFor } from "@/lib/default-avatar";
import { MediaGallery } from "@/components/media-attachments";
import { LevelBadge } from "@/components/level-badge";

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

type ActivityPost = { id: string; body: string; created_at: string; media_json: string };
type ActivityReply = { id: string; body: string; created_at: string; media_json: string; post_preview: string };
type ActivityMedia = { id: string; filename: string; mime: string; size: number };

function timeAgo(value: string) {
  const stamp = new Date(value.includes("T") ? value : `${value.replace(" ", "T")}Z`).getTime();
  const minutes = Math.max(0, Math.floor((Date.now() - stamp) / 60_000));
  if (!Number.isFinite(minutes)) return "";
  if (minutes < 1) return "ahora";
  if (minutes < 60) return `hace ${minutes} min`;
  if (minutes < 1440) return `hace ${Math.floor(minutes / 60)} h`;
  return `hace ${Math.floor(minutes / 1440)} d`;
}

export function UserProfileModal({
  userId,
  viewerId,
  onClose,
  onMessage,
}: {
  userId: string | null;
  viewerId: string;
  onClose: () => void;
  onMessage: (userId: string) => void;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tab, setTab] = useState<"posts" | "replies" | "media">("posts");
  const [posts, setPosts] = useState<ActivityPost[]>([]);
  const [replies, setReplies] = useState<ActivityReply[]>([]);
  const [media, setMedia] = useState<ActivityMedia[]>([]);
  const [friendBusy, setFriendBusy] = useState(false);
  const [friendLabel, setFriendLabel] = useState("Agregar");
  const [friendshipId, setFriendshipId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    setError("");
    setProfile(null);
    setTab("posts");
    void fetch(`/api/users/${encodeURIComponent(userId)}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "No pudimos cargar el perfil.");
        setProfile(result.profile);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "No pudimos cargar el perfil.");
      });
    setFriendshipId(null);
    void fetch(`/api/users/${encodeURIComponent(userId)}/wall`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const result = await response.json() as { friendship?: { id: string; status: string; requester_id: string } | null };
        const friendship = result.friendship;
        if (!friendship) { setFriendLabel("Agregar"); setFriendshipId(null); }
        else if (friendship.status === "accepted") { setFriendLabel("Eliminar amigo"); setFriendshipId(friendship.id); }
        else { setFriendLabel(friendship.requester_id === viewerId ? "Solicitud enviada" : "Pendiente"); setFriendshipId(friendship.id); }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [userId, viewerId]);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    setLoading(true);
    void fetch(`/api/users/${encodeURIComponent(userId)}/activity?tab=${tab}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "No pudimos cargar la actividad.");
        if (tab === "posts") setPosts(result.posts ?? []);
        if (tab === "replies") setReplies(result.replies ?? []);
        if (tab === "media") setMedia(result.media ?? []);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "No pudimos cargar la actividad.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [userId, tab]);

  useEffect(() => {
    if (!userId) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = ""; document.removeEventListener("keydown", onKey); };
  }, [userId, onClose]);

  async function requestFriendship() {
    if (!userId || friendBusy || friendLabel !== "Agregar") return;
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

  if (!userId) return null;
  const images = media.filter((item) => item.mime.startsWith("image/"));

  return createPortal(<div className="user-profile-modal" role="presentation" onClick={onClose}>
    <div className="user-profile-dialog" role="dialog" aria-modal="true" aria-label="Perfil" onClick={(event) => event.stopPropagation()}>
      <header className="user-profile-header">
        <button type="button" aria-label="Cerrar" onClick={onClose}><ArrowLeft size={20} /></button>
        <strong>{profile?.name ?? "Perfil"}</strong>
        <button type="button" className="user-profile-close" aria-label="Cerrar perfil" onClick={onClose}><X size={18} /></button>
      </header>
      {error ? <p className="user-profile-state" role="alert">{error}</p> : profile ? <>
        <div className="user-profile-banner" data-empty={!profile.has_banner || undefined} style={profile.has_banner ? { backgroundImage: `url("/api/auth/banner?user=${encodeURIComponent(profile.id)}")` } : undefined} />
        <div className="user-profile-body">
          <div className="user-profile-top">
            <Avatar className="user-profile-avatar" size="lg">
              <Avatar.Image src={profile.has_avatar ? `/api/auth/avatar?user=${encodeURIComponent(profile.id)}` : defaultAvatarFor(profile.name)} alt="" />
              <Avatar.Fallback><UserRound size={28} /></Avatar.Fallback>
            </Avatar>
            {profile.id !== viewerId && <div className="user-profile-actions">
              {friendLabel === "Eliminar amigo"
                ? <Button variant="outline" size="sm" isDisabled={friendBusy} onPress={() => void removeFriendship()}><UserMinus size={14} />Eliminar amigo</Button>
                : <Button variant="outline" size="sm" isDisabled={friendBusy || friendLabel !== "Agregar"} onPress={() => void requestFriendship()}><UserPlus size={14} />{friendLabel}</Button>}
              <Button variant="outline" size="sm" onPress={() => { onClose(); onMessage(profile.id); }}><MessageCircle size={14} />Mensaje</Button>
            </div>}
          </div>
          <div className="user-profile-identity">
            <strong>{profile.name}</strong>
            {typeof profile.xp === "number" && <LevelBadge xp={profile.xp} />}
            {profile.handle && <span>@{profile.handle}</span>}
          </div>
          {profile.bio && <p className="user-profile-bio">{profile.bio}</p>}
          <ul className="user-profile-meta">
            {profile.campus && <li><MapPin size={14} /><span>{profile.campus}</span></li>}
            {profile.career && <li><GraduationCap size={14} /><span>{profile.career}</span></li>}
          </ul>
          <nav className="user-profile-tabs" aria-label="Actividad">
            <button type="button" aria-pressed={tab === "posts"} onClick={() => setTab("posts")}>Posts</button>
            <button type="button" aria-pressed={tab === "replies"} onClick={() => setTab("replies")}>Respuestas</button>
            <button type="button" aria-pressed={tab === "media"} onClick={() => setTab("media")}>Media</button>
          </nav>
          {loading ? <p className="user-profile-state">Cargando…</p> : tab === "posts" ? (posts.length ? posts.map((post) => <article key={post.id} className="user-profile-item">
            <p>{post.body}</p>
            <MediaGallery json={post.media_json} />
            <time dateTime={post.created_at}>{timeAgo(post.created_at)}</time>
          </article>) : <p className="user-profile-state">Sin posts.</p>) : tab === "replies" ? (replies.length ? replies.map((reply) => <article key={reply.id} className="user-profile-item">
            {reply.post_preview && <small>En respuesta a: {reply.post_preview}</small>}
            <p>{reply.body}</p>
            <MediaGallery json={reply.media_json} />
            <time dateTime={reply.created_at}>{timeAgo(reply.created_at)}</time>
          </article>) : <p className="user-profile-state">Sin respuestas.</p>) : (images.length ? <MediaGallery json={JSON.stringify(images.map(({ id, filename, mime, size }) => ({ id, filename, mime, size })))} /> : <p className="user-profile-state">Sin media.</p>)}
        </div>
      </> : <p className="user-profile-state">Cargando perfil…</p>}
    </div>
  </div>, document.body);
}
