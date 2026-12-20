"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Avatar, Button, Card, TextArea, Typography } from "@heroui/react";
import { CalendarDays, MapPin, GraduationCap, UserPlus, UserRound, Users, Pencil, Check, X } from "lucide-react";
import { defaultAvatarFor } from "@/lib/default-avatar";

export type ProfileFriend = {
  id: string;
  name: string;
  username: string | null;
  avatar_id: string | null;
  friendship_id: string;
};

export type ProfileSuggestion = {
  id: string;
  name: string;
  username: string | null;
  avatar_id: string | null;
  campus: string | null;
  faculty: string | null;
};

export type WallPost = {
  id: string;
  body: string;
  created_at: string;
  author: { id: string; name: string; username: string | null; avatar_id: string | null };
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
  };
  username: string;
  hasAvatar: boolean;
  editing: boolean;
  onEdit: () => void;
  editForm: ReactNode;
}) {
  const [tab, setTab] = useState<"muro" | "amigos" | "solicitudes">("muro");
  const [friends, setFriends] = useState<ProfileFriend[]>([]);
  const [incoming, setIncoming] = useState<IncomingRequest[]>([]);
  const [suggestions, setSuggestions] = useState<ProfileSuggestion[]>([]);
  const [posts, setPosts] = useState<WallPost[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadSocial() {
    setLoading(true);
    try {
      const [friendsRes, suggestionsRes, wallRes] = await Promise.all([
        fetch("/api/friends", { cache: "no-store" }),
        fetch("/api/friends/suggestions", { cache: "no-store" }),
        fetch(`/api/users/${encodeURIComponent(userId)}/wall`, { cache: "no-store" }),
      ]);
      if (friendsRes.ok) {
        const data = await friendsRes.json() as { friends?: ProfileFriend[]; incoming?: IncomingRequest[] };
        setFriends(data.friends ?? []);
        setIncoming(data.incoming ?? []);
      }
      if (suggestionsRes.ok) {
        const data = await suggestionsRes.json() as { suggestions?: ProfileSuggestion[] };
        setSuggestions(data.suggestions ?? []);
      }
      if (wallRes.ok) {
        const data = await wallRes.json() as { posts?: WallPost[] };
        setPosts(data.posts ?? []);
      }
    } catch {
      setMessage("No pudimos cargar tu muro.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadSocial(); }, [userId]);

  async function publish(event: FormEvent) {
    event.preventDefault();
    if (busy || !draft.trim()) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/users/${encodeURIComponent(userId)}/wall`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: draft.trim() }),
      });
      const result = await response.json().catch(() => null) as { error?: string; post?: WallPost } | null;
      if (!response.ok) throw new Error(result?.error ?? "No pudimos publicar.");
      if (result?.post) setPosts((current) => [result.post!, ...current]);
      setDraft("");
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "No pudimos publicar.");
    } finally {
      setBusy(false);
    }
  }

  async function removePost(id: string) {
    const response = await fetch(`/api/wall/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
    if (!response?.ok) return;
    setPosts((current) => current.filter((post) => post.id !== id));
  }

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

  async function unfriend(friendshipId: string) {
    const response = await fetch(`/api/friends/${encodeURIComponent(friendshipId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "unfriend" }),
    }).catch(() => null);
    if (!response?.ok) return;
    await loadSocial();
  }

  const birthday = account.birthDate
    ? new Date(`${account.birthDate}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "long" })
    : null;

  return <div className="profile-wall">
    <Card className="dashboard-profile-card profile-wall-header">
      <div className="dashboard-profile-banner" style={account.hasBanner ? { backgroundImage: 'url("/api/auth/banner")' } : undefined} />
      <div className="profile-wall-header-row">
        <Avatar size="lg" className="dashboard-profile-avatar profile-wall-header-avatar">
          {hasAvatar && <Avatar.Image src="/api/auth/avatar" alt="" />}
          <Avatar.Fallback><UserRound size={28} /></Avatar.Fallback>
        </Avatar>
        <div className="profile-wall-header-copy">
          <Typography type="h2">{account.name}</Typography>
          <Typography type="body-sm" color="muted">@{username}</Typography>
        </div>
        <div className="profile-wall-header-actions">
          <Button variant="outline" size="sm" onPress={onEdit}><Pencil size={15} />{editing ? "Cerrar" : "Personalizar"}</Button>
        </div>
      </div>
      <nav className="profile-wall-tabs" aria-label="Secciones del perfil">
        <button type="button" aria-pressed={tab === "muro"} onClick={() => setTab("muro")}>Muro</button>
        <button type="button" aria-pressed={tab === "amigos"} onClick={() => setTab("amigos")}>Amigos{friends.length ? ` · ${friends.length}` : ""}</button>
        <button type="button" aria-pressed={tab === "solicitudes"} onClick={() => setTab("solicitudes")}>Solicitudes{incoming.length ? ` · ${incoming.length}` : ""}</button>
      </nav>
    </Card>

    {editing ? editForm : <div className="profile-wall-grid">
      <aside className="profile-wall-sidebar">
        <Card className="dashboard-info-card profile-wall-panel">
          <Typography type="h3">Info</Typography>
          {account.bio && <p className="profile-wall-bio">{account.bio}</p>}
          <ul className="profile-wall-meta">
            {account.campus && <li><MapPin size={15} aria-hidden="true" /><span>{account.campus}</span></li>}
            {account.faculty && <li><GraduationCap size={15} aria-hidden="true" /><span>{account.faculty}</span></li>}
            {account.career && <li><GraduationCap size={15} aria-hidden="true" /><span>{account.career}</span></li>}
            {birthday && <li><CalendarDays size={15} aria-hidden="true" /><span>{birthday}</span></li>}
            <li><CalendarDays size={15} aria-hidden="true" /><span>{account.savedPlans} horarios guardados</span></li>
          </ul>
        </Card>
        <Card className="dashboard-info-card profile-wall-panel">
          <div className="profile-wall-panel-head">
            <Typography type="h3">Amigos</Typography>
            <button type="button" className="profile-wall-text-button" onClick={() => setTab("amigos")}>{friends.length}</button>
          </div>
          {friends.length ? <div className="profile-wall-friends-grid" aria-label="Amigos">
            {friends.slice(0, 6).map((friend) => <div key={friend.id} className="profile-wall-friend-tile" title={friend.name}>
              <PersonAvatar name={friend.name} avatarId={friend.avatar_id} />
              <span>{friend.name.split(" ")[0]}</span>
            </div>)}
          </div> : <p className="profile-wall-empty">Aún no tienes amigos. Envía solicitudes desde las sugerencias.</p>}
        </Card>
      </aside>

      <section className="profile-wall-main" aria-label="Muro">
        {tab === "muro" && <>
          <Card className="dashboard-info-card profile-wall-composer">
            <form onSubmit={(event) => void publish(event)}>
              <TextArea aria-label="Publicar en tu muro" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={1000} rows={3} placeholder="Escribe algo en tu muro…" />
              <div className="profile-wall-composer-actions">
                <span>{draft.length}/1000</span>
                <Button type="submit" variant="primary" isDisabled={busy || !draft.trim()}>{busy ? "Publicando…" : "Publicar"}</Button>
              </div>
            </form>
          </Card>
          {loading ? <p className="profile-wall-empty">Cargando publicaciones…</p> : posts.length ? posts.map((post) => <article key={post.id} className="profile-wall-post">
            <PersonAvatar name={post.author.name} avatarId={post.author.avatar_id} size="md" />
            <div className="profile-wall-post-body">
              <header><strong>{post.author.name}</strong>{post.author.username && <span>@{post.author.username}</span>}<time dateTime={post.created_at}>{timeAgo(post.created_at)}</time></header>
              <p>{post.body}</p>
              {(post.author.id === userId) && <button type="button" className="profile-wall-text-button" onClick={() => void removePost(post.id)}>Eliminar</button>}
            </div>
          </article>) : <Card className="dashboard-info-card profile-wall-empty-card"><Users size={22} /><strong>Tu muro está vacío</strong><span>Publica la primera actualización para tus amigos.</span></Card>}
        </>}

        {tab === "amigos" && <Card className="dashboard-info-card profile-wall-panel">
          <Typography type="h3">Amigos</Typography>
          {friends.length ? <ul className="profile-wall-friend-list">{friends.map((friend) => <li key={friend.id}>
            <PersonAvatar name={friend.name} avatarId={friend.avatar_id} size="md" />
            <span><strong>{friend.name}</strong>{friend.username && <small>@{friend.username}</small>}</span>
            <Button size="sm" variant="outline" onPress={() => void unfriend(friend.friendship_id)}>Eliminar</Button>
          </li>)}</ul> : <p className="profile-wall-empty">Todavía no tienes amigos aceptados.</p>}
        </Card>}

        {tab === "solicitudes" && <Card className="dashboard-info-card profile-wall-panel">
          <Typography type="h3">Solicitudes</Typography>
          {incoming.length ? <ul className="profile-wall-friend-list">{incoming.map((request) => <li key={request.friendship_id}>
            <PersonAvatar name={request.name} avatarId={request.avatar_id} size="md" />
            <span><strong>{request.name}</strong>{request.username && <small>@{request.username}</small>}</span>
            <div className="profile-wall-request-actions">
              <Button size="sm" variant="primary" isIconOnly aria-label="Aceptar" onPress={() => void respondRequest(request.friendship_id, "accept")}><Check size={16} /></Button>
              <Button size="sm" variant="outline" isIconOnly aria-label="Rechazar" onPress={() => void respondRequest(request.friendship_id, "decline")}><X size={16} /></Button>
            </div>
          </li>)}</ul> : <p className="profile-wall-empty">No tienes solicitudes pendientes.</p>}
        </Card>}
      </section>

      <aside className="profile-wall-suggestions">
        <Card className="dashboard-info-card profile-wall-panel">
          <Typography type="h3">Sugerencias</Typography>
          {suggestions.length ? <ul className="profile-wall-suggestion-list">{suggestions.map((person) => <li key={person.id}>
            <PersonAvatar name={person.name} avatarId={person.avatar_id} />
            <span><strong>{person.name}</strong><small>{[person.campus, person.faculty].filter(Boolean).join(" · ") || (person.username ? `@${person.username}` : "En UABC.app")}</small></span>
            <Button size="sm" variant="outline" onPress={() => void sendRequest(person.id)}><UserPlus size={14} />Agregar</Button>
          </li>)}</ul> : <p className="profile-wall-empty">No hay sugerencias por ahora.</p>}
        </Card>
      </aside>
    </div>}

    {message && <p role="status" className="dashboard-form-message">{message}</p>}
  </div>;
}
