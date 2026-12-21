"use client";

import { useEffect, useMemo, useState } from "react";
import { Avatar, Button, Popover } from "@heroui/react";
import { BadgeCheck, GraduationCap, Link2, MapPin, MessageCircle, UserPlus, UserRound } from "lucide-react";
import { FeedMarkdown } from "@/components/feed-markdown";
import { defaultAvatarFor } from "@/lib/default-avatar";
import { isProfileAccent } from "@/lib/profile-accents";
import { showsStaffBadge, technicalStaffLabel } from "@/lib/staff";

type Profile = {
  id: string;
  name: string;
  handle: string | null;
  bio: string | null;
  website: string | null;
  role?: string;
  favorite_color?: string | null;
  has_avatar: number;
  has_banner: number;
  campus: string | null;
  faculty: string | null;
  career: string | null;
};

type FriendshipState = { id: string; status: "pending" | "accepted"; requester_id: string } | null;

export function FeedProfilePreview({ userId, anchor, viewerId, onClose, onMessage, onOpenFullProfile }: {
  userId: string | null;
  anchor: HTMLElement | null;
  viewerId: string;
  onClose: () => void;
  onMessage: (userId: string) => void;
  onOpenFullProfile: (userId: string) => void;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [friendship, setFriendship] = useState<FriendshipState>(null);
  const [friendBusy, setFriendBusy] = useState(false);
  const [error, setError] = useState("");
  const triggerRef = useMemo(() => ({ current: anchor }), [anchor]);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    void fetch(`/api/users/${encodeURIComponent(userId)}`, { cache: "no-store", signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "No pudimos cargar el perfil.");
        setProfile(result.profile);
      })
      .catch(cause => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "No pudimos cargar el perfil.");
      });
    void fetch(`/api/users/${encodeURIComponent(userId)}/wall`, { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) return;
        const result = await response.json() as { friendship?: FriendshipState };
        setFriendship(result.friendship ?? null);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [userId]);

  async function requestFriendship() {
    if (!userId || friendBusy) return;
    setFriendBusy(true);
    try {
      const response = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const result = await response.json().catch(() => null) as { friendship?: FriendshipState; error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "No pudimos enviar la solicitud.");
      setFriendship(result?.friendship ?? { id: "pending", status: "pending", requester_id: viewerId });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos enviar la solicitud.");
    } finally {
      setFriendBusy(false);
    }
  }

  const shown = profile?.id === userId ? profile : null;
  const friendLabel = friendship?.status === "accepted" ? "Amigos" : friendship?.status === "pending" ? (friendship.requester_id === viewerId ? "Solicitud enviada" : "Responder en perfil") : "Agregar";
  const accent = isProfileAccent(shown?.favorite_color) ? shown!.favorite_color!.toLowerCase() : undefined;
  return <Popover.Content className="feed-profile-popover" isOpen={Boolean(userId && anchor)} onOpenChange={open => { if (!open) { onClose(); setProfile(null); setFriendship(null); setError(""); } }} triggerRef={triggerRef} placement="bottom start" offset={10}>
    <Popover.Dialog className="feed-profile-panel" key={userId ?? "closed"} style={accent ? { ["--profile-accent" as string]: accent } : undefined}>
      <Popover.Heading className="sr-only">Perfil de {shown?.name ?? "usuario"}</Popover.Heading>
      {error ? <p className="feed-profile-state" role="alert">{error}</p> : shown ? <>
        <button type="button" className="feed-profile-open" onClick={() => { onClose(); onOpenFullProfile(shown.id); }}>
          {shown.has_banner ? <div className="feed-profile-banner"><img src={`/api/auth/banner?user=${encodeURIComponent(shown.id)}`} alt="" /></div> : null}
          <div className="feed-profile-content">
            <div className="feed-profile-top" data-banner={Boolean(shown.has_banner)}>
              <Avatar className="feed-profile-avatar" size="lg"><Avatar.Image src={shown.has_avatar ? `/api/auth/avatar?user=${encodeURIComponent(shown.id)}` : defaultAvatarFor(shown.name)} alt="" /><Avatar.Fallback><UserRound size={24} aria-hidden="true" /></Avatar.Fallback></Avatar>
            </div>
            <div className="feed-profile-identity"><strong>{shown.name}</strong>{shown.handle && <span>@{shown.handle}</span>}</div>
            {shown.bio && <p className="feed-profile-bio"><FeedMarkdown body={shown.bio} onOpenProfile={(id) => { onClose(); onOpenFullProfile(id); }} /></p>}
            {(shown.campus || shown.career || showsStaffBadge(shown.role) || shown.website) && <ul className="feed-profile-meta">
              {shown.campus && <li><MapPin size={14} aria-hidden="true" /><span>{shown.campus}</span></li>}
              {shown.career && <li><GraduationCap size={14} aria-hidden="true" /><span>{shown.career}</span></li>}
              {showsStaffBadge(shown.role) && <li className="feed-profile-staff"><BadgeCheck size={14} aria-hidden="true" /><span>{technicalStaffLabel}</span></li>}
              {shown.website && <li><Link2 size={14} aria-hidden="true" /><span>{shown.website.replace(/^https?:\/\//i, "")}</span></li>}
            </ul>}
          </div>
        </button>
        {shown.id !== viewerId && <div className="feed-profile-actions feed-profile-actions-bar">
          <Button variant="outline" size="sm" className="feed-profile-message" isDisabled={friendBusy || friendship?.status === "accepted" || (friendship?.status === "pending" && friendship.requester_id === viewerId)} onPress={() => void requestFriendship()}><UserPlus size={15} aria-hidden="true" /> {friendLabel}</Button>
          <Button variant="outline" size="sm" className="feed-profile-message" onPress={() => { onClose(); onMessage(shown.id); }}><MessageCircle size={15} aria-hidden="true" /> Mensaje</Button>
        </div>}
      </> : <div className="feed-profile-state" aria-busy="true" aria-label="Cargando perfil" />}
    </Popover.Dialog>
  </Popover.Content>;
}
