"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, AlertDialog, Avatar, Button, Card, EmptyState, Input, Label, ListBox, Select, Switch, TextArea, Typography, useOverlayState } from "@heroui/react";
import { Bell, CalendarDays, Camera, Download, FolderOpen, Heart, MessageCircle, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { academicOptions } from "@/lib/academic-offer";
import { defaultAvatarFor } from "@/lib/default-avatar";
import type { PersonalNotification, SavedPlanRow } from "@/lib/db";
import type { Bundle } from "@/lib/scheduler";

export type DashboardAccount = {
  id: string; email: string; name: string; firstName: string; lastName: string;
  campus: string | null; faculty: string | null; career: string | null; bio: string | null; birthDate: string | null; hasBanner: boolean;
  savedPlans: number; role: string; showCampus: boolean; showFaculty: boolean;
  showCareer: boolean; allowPostLikes: boolean; allowPostComments: boolean;
};

async function responseMessage(response: Response, fallback: string) {
  const result = await response.json().catch(() => null) as { error?: string } | null;
  return result?.error ?? fallback;
}

export function ProfileSection({ account, username, hasAvatar }: { account: DashboardAccount; username: string; hasAvatar: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [user, setUser] = useState(username);
  const [firstName, setFirstName] = useState(account.firstName || account.name.split(" ")[0] || "");
  const [lastName, setLastName] = useState(account.lastName || account.name.split(" ").slice(1).join(" ") || "");
  const [bio, setBio] = useState(account.bio ?? "");
  const [birthDate, setBirthDate] = useState(account.birthDate ?? "");
  const [campus, setCampus] = useState(account.campus ?? "");
  const [faculty, setFaculty] = useState(account.faculty ?? "");
  const [career, setCareer] = useState(account.career ?? "");
  const [showCampus, setShowCampus] = useState(account.showCampus);
  const [showFaculty, setShowFaculty] = useState(account.showFaculty);
  const [showCareer, setShowCareer] = useState(account.showCareer);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [banner, setBanner] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const campuses = [...new Set(academicOptions.map((option) => option.campus))];
  const faculties = [...new Set(academicOptions.filter((option) => option.campus === campus).map((option) => option.faculty))];
  const careers = academicOptions.filter((option) => option.campus === campus && option.faculty === faculty).map((option) => option.career);

  useEffect(() => {
    if (!avatar) { setAvatarPreview(null); return; }
    const url = URL.createObjectURL(avatar);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatar]);

  useEffect(() => {
    if (!banner) { setBannerPreview(null); return; }
    const url = URL.createObjectURL(banner);
    setBannerPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [banner]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setMessage("");
    const form = new FormData();
    for (const [key, value] of Object.entries({ username: user, firstName, lastName, bio, birthDate, campus, faculty, career,
      showCampus: String(showCampus), showFaculty: String(showFaculty), showCareer: String(showCareer) })) form.set(key, value);
    if (avatar) form.set("avatar", avatar);
    if (banner) form.set("banner", banner);
    try {
      const response = await fetch("/api/auth/profile", { method: "PATCH", body: form });
      if (!response.ok) throw new Error(await responseMessage(response, "No pudimos guardar el perfil."));
      setEditing(false); setAvatar(null); setBanner(null); setMessage("Perfil actualizado."); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "No pudimos guardar el perfil."); }
    finally { setBusy(false); }
  }

  return <div className="dashboard-section-stack">
    <Card className="dashboard-profile-card dashboard-profile-header">
      <div className="dashboard-profile-banner" style={bannerPreview || account.hasBanner ? { backgroundImage: `url("${bannerPreview ?? "/api/auth/banner"}")` } : undefined} />
      <div className="dashboard-profile-identity">
        <Avatar size="lg" className="dashboard-profile-avatar"><Avatar.Image src={avatarPreview ?? (hasAvatar ? "/api/auth/avatar" : defaultAvatarFor(username))} alt="" /><Avatar.Fallback><UserRound size={28} /></Avatar.Fallback></Avatar>
        <div><Typography type="h2">{account.name}</Typography><Typography type="body-sm" color="muted">@{username}</Typography>{account.bio && <Typography type="body-sm">{account.bio}</Typography>}</div>
        <Button variant="outline" onPress={() => { setEditing((value) => !value); setMessage(""); }}><Pencil size={16} />{editing ? "Cancelar" : "Editar perfil"}</Button>
      </div>
    </Card>
    {editing ? <form className="dashboard-profile-form" onSubmit={(event) => void save(event)}>
      <Card className="dashboard-info-card"><Typography type="h3">Tu perfil</Typography>
        <div className="dashboard-profile-fields"><label className="dashboard-profile-upload"><span><Camera size={16} /> Avatar</span><Input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setAvatar(event.target.files?.[0] ?? null)} /></label>
          <label className="dashboard-profile-upload"><span><Camera size={16} /> Banner</span><Input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setBanner(event.target.files?.[0] ?? null)} /></label>
          <label>Usuario<Input value={user} onChange={(event) => setUser(event.target.value)} required minLength={3} maxLength={24} /></label>
          <label>Nombre<Input value={firstName} onChange={(event) => setFirstName(event.target.value)} required minLength={2} maxLength={80} /></label>
          <label>Apellido<Input value={lastName} onChange={(event) => setLastName(event.target.value)} required minLength={2} maxLength={80} /></label>
          <label>Fecha de nacimiento<Input type="date" value={birthDate} max={new Date().toISOString().slice(0, 10)} onChange={(event) => setBirthDate(event.target.value)} /></label>
          <label className="dashboard-profile-wide">Bio<TextArea value={bio} onChange={(event) => setBio(event.target.value)} maxLength={240} rows={3} /></label></div>
      </Card>
      <Card className="dashboard-info-card"><Typography type="h3">Universidad</Typography>
        <div className="dashboard-profile-fields"><Select value={campus || null} placeholder="Elige tu campus" onChange={(value) => { setCampus(String(value ?? "")); setFaculty(""); setCareer(""); }}><Label>Campus</Label><Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger><Select.Popover><ListBox>{campuses.map((value) => <ListBox.Item id={value} key={value} textValue={value}>{value}</ListBox.Item>)}</ListBox></Select.Popover></Select>
          <Select value={faculty || null} placeholder="Elige tu unidad" isDisabled={!campus} onChange={(value) => { setFaculty(String(value ?? "")); setCareer(""); }}><Label>Unidad académica</Label><Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger><Select.Popover><ListBox>{faculties.map((value) => <ListBox.Item id={value} key={value} textValue={value}>{value}</ListBox.Item>)}</ListBox></Select.Popover></Select>
          <Select className="dashboard-profile-wide" value={career || null} placeholder="Elige tu carrera" isDisabled={!faculty} onChange={(value) => setCareer(String(value ?? ""))}><Label>Carrera</Label><Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger><Select.Popover><ListBox>{careers.map((value) => <ListBox.Item id={value} key={value} textValue={value}>{value}</ListBox.Item>)}</ListBox></Select.Popover></Select></div>
      </Card>
      <Card className="dashboard-info-card"><Typography type="h3">Qué muestras en tu perfil</Typography>
        <div className="dashboard-toggle-list">{[["Mostrar campus", showCampus, setShowCampus], ["Mostrar unidad académica", showFaculty, setShowFaculty], ["Mostrar carrera", showCareer, setShowCareer]].map(([label, selected, setter]) => <div key={label as string}><span>{label as string}</span><Switch aria-label={label as string} isSelected={selected as boolean} onChange={setter as (value: boolean) => void}><Switch.Control><Switch.Thumb /></Switch.Control></Switch></div>)}</div>
      </Card>
      <div className="dashboard-form-actions">{message && <p role="alert" className="dashboard-form-message">{message}</p>}<Button type="submit" variant="primary" isDisabled={busy}>{busy ? "Guardando…" : "Guardar cambios"}</Button></div>
    </form> : <div className="dashboard-section-columns"><Card className="dashboard-info-card"><Typography type="h3">Tu información</Typography><dl><div><dt>Campus</dt><dd>{account.campus ?? "Sin elegir"}</dd></div><div><dt>Unidad académica</dt><dd>{account.faculty ?? "Sin elegir"}</dd></div><div><dt>Carrera</dt><dd>{account.career ?? "Sin elegir"}</dd></div><div><dt>Cumpleaños</dt><dd>{account.birthDate ? new Date(`${account.birthDate}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "long" }) : "Sin elegir"}</dd></div></dl></Card><Card className="dashboard-info-card"><Typography type="h3">Tu actividad</Typography><p><CalendarDays size={17} />{account.savedPlans} horarios guardados</p><Link href="/dashboard/horarios" className="dashboard-text-link">Ver mis horarios →</Link></Card></div>}
    {!editing && message && <p role="status" className="dashboard-form-message">{message}</p>}
  </div>;
}

export function NotificationsSection({ notifications, onFeed }: { notifications: PersonalNotification[]; onFeed: () => void }) {
  return <div className="dashboard-section-stack dashboard-notifications">
    {notifications.length ? notifications.map((item) => <Card key={item.id} className="dashboard-notification-card">
      <span className="dashboard-activity-icon">{item.kind === "like" ? <Heart size={18} /> : <MessageCircle size={18} />}</span>
      <div><Typography type="body-sm" weight="semibold">{item.actor} {item.kind === "like" ? "le dio me gusta a tu publicación" : "comentó una publicación relacionada contigo"}</Typography><Typography type="body-sm" color="muted">{item.detail}</Typography></div>
      <Button size="sm" variant="outline" onPress={() => { onFeed(); window.setTimeout(() => document.getElementById(`post-${item.post_id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 360); }}>Ver</Button>
    </Card>) : <Card className="dashboard-info-card dashboard-empty-state"><Bell size={22} /><Typography type="body-sm">No tienes notificaciones todavía.</Typography><Typography type="body-sm" color="muted">Aquí aparecerán las interacciones con tus publicaciones.</Typography></Card>}
  </div>;
}

export function SettingsSection({ account, onProfile }: { account: DashboardAccount; onProfile: () => void }) {
  const router = useRouter();
  const [likes, setLikes] = useState(account.allowPostLikes);
  const [comments, setComments] = useState(account.allowPostComments);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function update(nextLikes: boolean, nextComments: boolean) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/preferences", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ allowPostLikes: nextLikes, allowPostComments: nextComments }) });
      if (!response.ok) throw new Error(await responseMessage(response, "No pudimos guardar la preferencia."));
      setLikes(nextLikes); setComments(nextComments); router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos guardar la preferencia."); }
    finally { setBusy(false); }
  }
  return <div className="dashboard-section-stack"><Card className="dashboard-info-card"><Typography type="h3">Interacciones</Typography>
    <div className="dashboard-toggle-list"><div><span><strong>Permitir me gusta</strong><small>Otras personas pueden reaccionar a tus publicaciones.</small></span><Switch aria-label="Permitir me gusta" isSelected={likes} isDisabled={busy} onChange={(value) => void update(value, comments)}><Switch.Control><Switch.Thumb /></Switch.Control></Switch></div>
    <div><span><strong>Permitir comentarios</strong><small>Otras personas pueden responder a tus publicaciones.</small></span><Switch aria-label="Permitir comentarios" isSelected={comments} isDisabled={busy} onChange={(value) => void update(likes, value)}><Switch.Control><Switch.Thumb /></Switch.Control></Switch></div></div>
    {error && <p role="alert" className="dashboard-form-message">{error}</p>}</Card>
    <Card className="dashboard-info-card"><Typography type="h3">Cuenta</Typography><dl><div><dt>Correo</dt><dd>{account.email}</dd></div></dl><Button variant="outline" onPress={onProfile}>Editar perfil</Button></Card>
  </div>;
}

export function SavedSchedulesSection({ initialPlans }: { initialPlans: SavedPlanRow[] }) {
  const [plans, setPlans] = useState(initialPlans);
  const [showImportNotice, setShowImportNotice] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const deleteDialog = useOverlayState();
  const [name, setName] = useState("");
  useEffect(() => { setPlans(initialPlans); }, [initialPlans]);

  async function rename(id: string) {
    setBusy(id); setError("");
    try {
      const response = await fetch(`/api/plans/${encodeURIComponent(id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      if (!response.ok) throw new Error(await responseMessage(response, "No pudimos renombrar el horario."));
      setPlans((current) => current.map((plan) => plan.id === id ? { ...plan, name: name.trim() } : plan)); setRenaming(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos renombrar el horario."); }
    finally { setBusy(null); }
  }
  async function remove(id: string) {
    setBusy(id); setError("");
    try {
      const response = await fetch(`/api/plans/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await responseMessage(response, "No pudimos eliminar el horario."));
      setPlans((current) => current.filter((plan) => plan.id !== id)); deleteDialog.close(); setPendingDelete(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos eliminar el horario."); }
    finally { setBusy(null); }
  }
  return <div className="dashboard-section-stack"><div className="dashboard-schedules-heading"><Typography type="body-sm" color="muted">{plans.length} {plans.length === 1 ? "horario guardado" : "horarios guardados"}</Typography>{plans.length > 0 && <Button variant="primary" onPress={() => { window.location.href = "/dashboard/horarios"; }}><Plus size={16} />Crear horario</Button>}</div>
    {error && <p role="alert" className="dashboard-form-message">{error}</p>}
    {plans.length ? plans.map((plan) => { let bundles: Bundle[] = []; try { bundles = JSON.parse(plan.data) as Bundle[]; } catch {} return <Card key={plan.id} className="dashboard-info-card dashboard-schedule-card"><div className="dashboard-schedule-head"><div><Typography type="h3">{plan.name}</Typography><Typography type="body-sm" color="muted">Oferta {plan.period} · {bundles.length} {bundles.length === 1 ? "materia" : "materias"}</Typography></div><CalendarDays size={22} /></div>
      {renaming === plan.id ? <form className="dashboard-rename" onSubmit={(event) => { event.preventDefault(); void rename(plan.id); }}><input aria-label="Nombre del horario" value={name} onChange={(event) => setName(event.target.value)} minLength={3} maxLength={80} required /><Button type="submit" size="sm" variant="primary" isDisabled={busy === plan.id}>Guardar</Button><Button size="sm" variant="outline" onPress={() => setRenaming(null)}>Cancelar</Button></form> : null}
      <div className="dashboard-schedule-courses">{bundles.map((bundle) => <span key={bundle.id}>{bundle.materia} · Grupo {bundle.grupoPagina}</span>)}</div>
      <details className="dashboard-schedule-detail"><summary>Ver clases y horarios</summary><div className="dashboard-schedule-sessions">{bundles.flatMap((bundle) => bundle.sessions.map((session, index) => <div key={`${bundle.id}-${index}`}><strong>{session.dia}</strong><span>{session.inicio}–{session.fin}</span><span>{bundle.materia}</span><small>Grupo {bundle.grupoPagina}</small></div>))}</div></details>
      <div className="dashboard-schedule-actions"><Button size="sm" variant="outline" onPress={() => { setName(plan.name); setRenaming(plan.id); }}><Pencil size={15} />Nombre</Button><Link className="dashboard-schedule-link" href={`/dashboard/horarios?edit=${encodeURIComponent(plan.id)}`}><Pencil size={15} />Editar grupos</Link><a className="dashboard-schedule-link" href={`/api/plans/${encodeURIComponent(plan.id)}`}><Download size={15} />CSV</a><Button size="sm" variant="outline" className="dashboard-delete-plan" isDisabled={busy === plan.id} onPress={() => { setPendingDelete(plan.id); deleteDialog.open(); }}><Trash2 size={15} />Eliminar</Button></div>
    </Card>; }) : <EmptyState className="dashboard-schedules-empty"><span className="dashboard-schedules-empty-icon"><FolderOpen size={26} strokeWidth={1.7} aria-hidden="true" /></span><Typography type="h3">Aún no tienes horarios</Typography><Typography type="body-sm" color="muted">Crea tu primer horario para organizar tus materias.</Typography><div className="dashboard-schedules-empty-actions"><Button variant="primary" onPress={() => { window.location.href = "/dashboard/horarios"; }}>Crear horario</Button><Button variant="outline" onPress={() => setShowImportNotice(true)}>Importar</Button></div>{showImportNotice && <Alert status="warning" className="dashboard-schedules-import-alert"><Alert.Indicator /><Alert.Content><Alert.Description>Importar horarios todavía no está disponible.</Alert.Description></Alert.Content></Alert>}</EmptyState>}
    <AlertDialog isOpen={deleteDialog.isOpen} onOpenChange={deleteDialog.setOpen}><AlertDialog.Backdrop><AlertDialog.Container size="sm"><AlertDialog.Dialog><AlertDialog.Header><AlertDialog.Icon status="warning" /><AlertDialog.Heading>¿Eliminar horario?</AlertDialog.Heading></AlertDialog.Header><AlertDialog.Body>El horario guardado se eliminará de tu cuenta.</AlertDialog.Body><AlertDialog.Footer><Button variant="outline" onPress={() => { deleteDialog.close(); setPendingDelete(null); }}>Cancelar</Button><Button variant="primary" isDisabled={!pendingDelete || Boolean(busy)} onPress={() => { if (pendingDelete) void remove(pendingDelete); }}>Eliminar</Button></AlertDialog.Footer></AlertDialog.Dialog></AlertDialog.Container></AlertDialog.Backdrop></AlertDialog>
  </div>;
}
