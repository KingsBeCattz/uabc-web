"use client";

import { useEffect, useMemo, useState } from "react";
import { Avatar, Button, Popover } from "@heroui/react";
import { MessageCircle, UserRound } from "lucide-react";
import { defaultAvatarFor } from "@/lib/default-avatar";

type Profile = {
  id: string;
  name: string;
  handle: string | null;
  bio: string | null;
  has_avatar: number;
  has_banner: number;
  campus: string | null;
  faculty: string | null;
  career: string | null;
};

export function FeedProfilePreview({ userId, anchor, viewerId, onClose, onMessage }: {
  userId: string | null;
  anchor: HTMLElement | null;
  viewerId: string;
  onClose: () => void;
  onMessage: (userId: string) => void;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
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
    return () => controller.abort();
  }, [userId]);

  const shown = profile?.id === userId ? profile : null;
  return <Popover.Content className="feed-profile-popover" isOpen={Boolean(userId && anchor)} onOpenChange={open => { if (!open) { onClose(); setProfile(null); setError(""); } }} triggerRef={triggerRef} placement="bottom start" offset={8}>
    <Popover.Dialog className="feed-profile-panel">
      <Popover.Heading className="sr-only">Perfil de {shown?.name ?? "usuario"}</Popover.Heading>
      {error ? <p className="feed-profile-state" role="alert">{error}</p> : shown ? <>
        {shown.has_banner ? <div className="feed-profile-banner"><img src={`/api/auth/banner?user=${encodeURIComponent(shown.id)}`} alt="" /></div> : null}
        <div className="feed-profile-content">
          <div className="feed-profile-top" data-banner={Boolean(shown.has_banner)}>
            <Avatar className="feed-profile-avatar" size="lg"><Avatar.Image src={shown.has_avatar ? `/api/auth/avatar?user=${encodeURIComponent(shown.id)}` : defaultAvatarFor(shown.name)} alt="" /><Avatar.Fallback><UserRound size={24} aria-hidden="true" /></Avatar.Fallback></Avatar>
            {shown.id !== viewerId && <Button variant="outline" size="sm" className="feed-profile-message" onPress={() => { onClose(); onMessage(shown.id); }}><MessageCircle size={15} aria-hidden="true" /> Mensaje</Button>}
          </div>
          <div className="feed-profile-identity"><strong>{shown.name}</strong>{shown.handle && <span>@{shown.handle}</span>}</div>
          {shown.bio && <p className="feed-profile-bio">{shown.bio}</p>}
          {(shown.campus || shown.faculty || shown.career) && <dl className="feed-profile-details">
            {shown.campus && <div><dt>Campus</dt><dd>{shown.campus}</dd></div>}
            {shown.faculty && <div><dt>Facultad</dt><dd>{shown.faculty}</dd></div>}
            {shown.career && <div><dt>Carrera</dt><dd>{shown.career}</dd></div>}
          </dl>}
        </div>
      </> : <p className="feed-profile-state" role="status">Cargando perfil…</p>}
    </Popover.Dialog>
  </Popover.Content>;
}
