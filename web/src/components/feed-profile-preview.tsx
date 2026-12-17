"use client";

import { useEffect, useState } from "react";
import { Avatar, Button, Modal } from "@heroui/react";
import { MessageCircle, UserRound } from "lucide-react";
import { defaultAvatarFor } from "@/lib/default-avatar";

type Profile = {
  id: string;
  name: string;
  handle: string | null;
  has_avatar: number;
  has_banner: number;
  campus: string | null;
  faculty: string | null;
  career: string | null;
};

export function FeedProfilePreview({ userId, viewerId, onClose, onMessage }: {
  userId: string | null;
  viewerId: string;
  onClose: () => void;
  onMessage: (userId: string) => void;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState("");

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
  return <Modal isOpen={Boolean(userId)} onOpenChange={open => { if (!open) { onClose(); setProfile(null); setError(""); } }}>
    <Modal.Backdrop><Modal.Container size="sm" scroll="inside"><Modal.Dialog className="feed-profile-dialog">
      <Modal.CloseTrigger aria-label="Cerrar perfil" />
      <Modal.Header className="feed-profile-header"><Modal.Heading className="sr-only">Perfil de {shown?.name ?? "usuario"}</Modal.Heading></Modal.Header>
      <Modal.Body className="feed-profile-body">
        {error ? <p className="feed-profile-state" role="alert">{error}</p> : shown ? <>
          <div className="feed-profile-banner">
            {shown.has_banner ? <img src={`/api/auth/banner?user=${encodeURIComponent(shown.id)}`} alt="" /> : null}
          </div>
          <Avatar className="feed-profile-avatar" size="lg"><Avatar.Image src={shown.has_avatar ? `/api/auth/avatar?user=${encodeURIComponent(shown.id)}` : defaultAvatarFor(shown.name)} alt="" /><Avatar.Fallback><UserRound size={26} aria-hidden="true" /></Avatar.Fallback></Avatar>
          <div className="feed-profile-identity"><strong>{shown.name}</strong>{shown.handle && <span>@{shown.handle}</span>}</div>
          {(shown.campus || shown.faculty || shown.career) && <dl className="feed-profile-details">
            {shown.campus && <div><dt>Campus</dt><dd>{shown.campus}</dd></div>}
            {shown.faculty && <div><dt>Facultad</dt><dd>{shown.faculty}</dd></div>}
            {shown.career && <div><dt>Carrera</dt><dd>{shown.career}</dd></div>}
          </dl>}
          {shown.id !== viewerId && <Button variant="primary" className="feed-profile-message" onPress={() => { onClose(); onMessage(shown.id); }}><MessageCircle size={17} aria-hidden="true" /> Enviar mensaje</Button>}
        </> : <p className="feed-profile-state" role="status">Cargando perfil…</p>}
      </Modal.Body>
    </Modal.Dialog></Modal.Container></Modal.Backdrop>
  </Modal>;
}
