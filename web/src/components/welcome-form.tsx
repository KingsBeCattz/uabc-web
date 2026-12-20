"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useReducedMotion } from "motion/react";
import { parseDate } from "@internationalized/date";
import { ArrowLeft, ArrowRight, ImagePlus, UserRound } from "lucide-react";
import {
  Button, Calendar, Card, ColorSwatchPicker, DateField, DatePicker, FieldError,
  Fieldset, Form, Input, Label, ListBox, Select, TextArea, TextField,
  Typography, parseColor,
} from "@heroui/react";
import { ImageCropDialog } from "@/components/image-crop-dialog";
import { JourneyProgress } from "@/components/journey-progress";
import { academicOptions } from "@/lib/academic-offer";

const steps = ["Usuario", "Nombre", "Carrera", "Personalización", "Avatar"] as const;
const stageToStep = [0, 1, 1, 2, 3, 4];
const stepToStage = [0, 1, 3, 4, 5];
const campuses = [...new Set(academicOptions.map((option) => option.campus))];
const colors = ["#00723f", "#ca4944", "#dd7c32", "#b48b24", "#26789b", "#7a5aa3", "#ce6495"];
const usernamePattern = /^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$/;
function validBirthDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value && date <= new Date();
}

export function WelcomeForm() {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const [stage, setStage] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [username, setUsername] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [campus, setCampus] = useState("");
  const [faculty, setFaculty] = useState("");
  const [career, setCareer] = useState("");
  const [color, setColor] = useState(colors[0]);
  const [bio, setBio] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [avatar, setAvatar] = useState<File | null>(null);
  const [banner, setBanner] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [bannerPreview, setBannerPreview] = useState("");
  const [cropSource, setCropSource] = useState<{ file: File; kind: "avatar" | "banner" } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const transitionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const faculties = [...new Set(academicOptions.filter((option) => option.campus === campus).map((option) => option.faculty))];
  const careers = [...new Set(academicOptions.filter((option) => option.campus === campus && option.faculty === faculty).map((option) => option.career))];

  useEffect(() => () => { if (transitionTimer.current) clearTimeout(transitionTimer.current); }, []);

  useEffect(() => {
    if (!avatar) { setAvatarPreview(""); return; }
    const url = URL.createObjectURL(avatar);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatar]);
  useEffect(() => {
    if (!banner) { setBannerPreview(""); return; }
    const url = URL.createObjectURL(banner);
    setBannerPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [banner]);

  function goTo(next: number) {
    if (transitioning || next === stage) return;
    setError("");
    if (reducedMotion) {
      setStage(next);
      setFurthest((current) => Math.max(current, next));
      return;
    }
    setTransitioning(true);
    transitionTimer.current = setTimeout(() => {
      setStage(next);
      setFurthest((current) => Math.max(current, next));
      setTransitioning(false);
      transitionTimer.current = null;
    }, 400);
  }

  function chooseImage(kind: "avatar" | "banner", file?: File) {
    if (!file) return;
    const limit = kind === "avatar" ? 2 : 4;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > limit * 1024 * 1024) {
      setError(`Elige una imagen PNG, JPEG o WebP de hasta ${limit} MB.`);
      return;
    }
    setError("");
    setCropSource({ file, kind });
  }

  async function next(skipMedia = false) {
    if (busy || transitioning) return;
    setError("");
    if (stage === 0) {
      const candidate = username.trim().toLowerCase();
      if (!usernamePattern.test(candidate)) { setError("Usa 3 a 24 caracteres: letras, números, puntos o guiones bajos."); return; }
      setBusy(true);
      try {
        const response = await fetch(`/api/auth/profile?username=${encodeURIComponent(candidate)}`);
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "No pudimos comprobar el usuario.");
        if (!result.available) { setError("Ese nombre de usuario ya está ocupado."); return; }
        setUsername(candidate);
        goTo(1);
      } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos comprobar el usuario."); }
      finally { setBusy(false); }
      return;
    }
    if (stage === 1) {
      if (firstName.trim().length < 2) { setError("Escribe tu primer nombre."); return; }
      goTo(2);
      return;
    }
    if (stage === 2) {
      if (lastName.trim().length < 2) { setError("Escribe tu apellido."); return; }
      goTo(3);
      return;
    }
    if (stage === 3) {
      if (!campus || !faculty || !career) { setError("Elige tu campus, unidad académica y carrera."); return; }
      goTo(4);
      return;
    }
    if (stage === 4) {
      if (bio.trim().length > 240) { setError("La bio puede tener hasta 240 caracteres."); return; }
      if (birthDate && !validBirthDate(birthDate)) { setError("Elige una fecha de nacimiento válida."); return; }
      goTo(5);
      return;
    }

    const form = new FormData();
    form.set("username", username);
    form.set("firstName", firstName);
    form.set("lastName", lastName);
    form.set("campus", campus);
    form.set("faculty", faculty);
    form.set("career", career);
    form.set("color", color);
    form.set("bio", bio);
    form.set("birthDate", birthDate);
    if (!skipMedia && avatar) form.set("avatar", avatar);
    if (!skipMedia && banner) form.set("banner", banner);
    setBusy(true);
    try {
      const response = await fetch("/api/auth/profile", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) {
        if (result.field === "academic") {
          goTo(3);
          window.setTimeout(() => setError(result.error ?? "Revisa tu carrera."), reducedMotion ? 0 : 410);
          return;
        }
        if (result.field === "birthDate" || result.field === "bio" || result.field === "color") {
          goTo(4);
          window.setTimeout(() => setError(result.error ?? "Revisa tus datos."), reducedMotion ? 0 : 410);
          return;
        }
        if (result.field === "username") goTo(0);
        throw new Error(result.error ?? "No pudimos guardar tu perfil.");
      }
      setLeaving(true);
      window.setTimeout(() => { router.push("/dashboard"); router.refresh(); }, reducedMotion ? 0 : 400);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos guardar tu perfil."); setBusy(false); }
  }

  const progressStep = stageToStep[stage];
  const simple = stage <= 2;
  const heading = ["Elige tu nombre de usuario", "¿Cuál es tu primer nombre?", "¿Y tu apellido?", "¿Dónde estudias?", "Personaliza tu perfil", "¡Queremos verte!"][stage];
  const content = <div className="welcome-panel" key={stage}>
    <Typography type="h1">{heading}</Typography>
    {stage <= 2 && <Form className="welcome-form" validationBehavior="aria" onSubmit={(event) => { event.preventDefault(); void next(); }}>
      <TextField isInvalid={Boolean(error)}>
        <Label>{stage === 0 ? "Usuario" : stage === 1 ? "Primer nombre" : "Apellido"}</Label>
        <Input autoFocus autoComplete={stage === 0 ? "username" : stage === 1 ? "given-name" : "family-name"} maxLength={stage === 0 ? 24 : 80}
          value={stage === 0 ? username : stage === 1 ? firstName : lastName}
          placeholder={stage === 0 ? "tu_usuario" : stage === 1 ? "Tu nombre" : "Tu apellido"}
          onChange={(event) => { const value = event.target.value; if (stage === 0) setUsername(value.toLowerCase()); else if (stage === 1) setFirstName(value); else setLastName(value); setError(""); }} />
        <FieldError>{error}</FieldError>
      </TextField>
      <div className="welcome-actions">{stage > 0 && <Button type="button" variant="outline" onPress={() => goTo(stage - 1)}><ArrowLeft size={16} />Volver</Button>}<Button type="submit" variant="primary" isDisabled={busy}>{busy ? "Comprobando" : "Siguiente"}<ArrowRight size={16} /></Button></div>
    </Form>}
    {stage === 3 && <div className="welcome-form welcome-academic-form">
      <Select value={campus || null} placeholder="Elige tu campus" onChange={(value) => { setCampus(String(value ?? "")); setFaculty(""); setCareer(""); setError(""); }}>
        <Label>Campus</Label>
        <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
        <Select.Popover><ListBox>{campuses.map((option) => <ListBox.Item id={option} key={option} textValue={option}>{option}</ListBox.Item>)}</ListBox></Select.Popover>
      </Select>
      <Select value={faculty || null} placeholder="Elige tu facultad" isDisabled={!campus} onChange={(value) => { setFaculty(String(value ?? "")); setCareer(""); setError(""); }}>
        <Label>Facultad o unidad académica</Label>
        <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
        <Select.Popover><ListBox>{faculties.map((option) => <ListBox.Item id={option} key={option} textValue={option}>{option}</ListBox.Item>)}</ListBox></Select.Popover>
      </Select>
      <Select value={career || null} placeholder="Elige tu carrera" isDisabled={!faculty} onChange={(value) => { setCareer(String(value ?? "")); setError(""); }}>
        <Label>Carrera</Label>
        <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
        <Select.Popover><ListBox>{careers.map((option) => <ListBox.Item id={option} key={option} textValue={option}>{option}</ListBox.Item>)}</ListBox></Select.Popover>
      </Select>
      {error && <p className="welcome-error" role="alert">{error}</p>}
      <div className="welcome-actions"><Button variant="outline" onPress={() => goTo(2)}><ArrowLeft size={16} />Volver</Button><Button variant="primary" onPress={() => void next()}>Siguiente<ArrowRight size={16} /></Button></div>
    </div>}
    {stage === 4 && <div className="welcome-form welcome-customization">
      <div className="welcome-color"><Label>Tu color favorito</Label><ColorSwatchPicker aria-label="Tu color favorito" value={parseColor(color)} onChange={(value) => setColor(value.toString("hex"))}>{colors.map((choice) => <ColorSwatchPicker.Item key={choice} color={choice}><ColorSwatchPicker.Swatch /><ColorSwatchPicker.Indicator /></ColorSwatchPicker.Item>)}</ColorSwatchPicker></div>
      <Fieldset><Fieldset.Legend>Dinos algo de ti</Fieldset.Legend><Fieldset.Group><TextField><Label>Bio</Label><TextArea value={bio} onChange={(event) => setBio(event.target.value)} maxLength={240} rows={3} placeholder="Una frase sobre ti" /></TextField></Fieldset.Group></Fieldset>
      <DatePicker value={birthDate ? parseDate(birthDate) : null} onChange={(value) => setBirthDate(value?.toString() ?? "")}>
        <Label>Fecha de nacimiento</Label>
        <DateField.Group><DateField.Input>{(segment) => <DateField.Segment segment={segment} />}</DateField.Input><DateField.Suffix><DatePicker.Trigger><DatePicker.TriggerIndicator /></DatePicker.Trigger></DateField.Suffix></DateField.Group>
        <DatePicker.Popover><Calendar aria-label="Fecha de nacimiento"><Calendar.Header><Calendar.YearPickerTrigger><Calendar.YearPickerTriggerHeading /><Calendar.YearPickerTriggerIndicator /></Calendar.YearPickerTrigger><Calendar.NavButton slot="previous" /><Calendar.NavButton slot="next" /></Calendar.Header><Calendar.Grid><Calendar.GridHeader>{(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}</Calendar.GridHeader><Calendar.GridBody>{(date) => <Calendar.Cell date={date} />}</Calendar.GridBody></Calendar.Grid></Calendar></DatePicker.Popover>
      </DatePicker>
      {error && <p className="welcome-error" role="alert">{error}</p>}
      <div className="welcome-actions"><Button variant="outline" onPress={() => goTo(3)}><ArrowLeft size={16} />Volver</Button><Button variant="primary" onPress={() => void next()}>Siguiente<ArrowRight size={16} /></Button></div>
    </div>}
    {stage === 5 && <div className="welcome-form welcome-media-form">
      <div className="welcome-upload-row">
        <label className="welcome-upload welcome-avatar-upload"><span>Avatar</span><span className="welcome-upload-preview">{avatarPreview ? <img src={avatarPreview} alt="Vista previa del avatar" /> : <UserRound size={28} aria-hidden="true" />}</span><span className="welcome-upload-action"><ImagePlus size={16} /> Elegir imagen</span><input aria-label="Subir avatar" accept="image/png,image/jpeg,image/webp" type="file" onChange={(event) => { chooseImage("avatar", event.target.files?.[0]); event.target.value = ""; }} /></label>
        <label className="welcome-upload welcome-banner-upload"><span>Banner</span><span className="welcome-upload-preview">{bannerPreview ? <img src={bannerPreview} alt="Vista previa del banner" /> : <ImagePlus size={28} aria-hidden="true" />}</span><span className="welcome-upload-action"><ImagePlus size={16} /> Elegir imagen</span><input aria-label="Subir banner" accept="image/png,image/jpeg,image/webp" type="file" onChange={(event) => { chooseImage("banner", event.target.files?.[0]); event.target.value = ""; }} /></label>
      </div>
      {error && <p className="welcome-error" role="alert">{error}</p>}
      <div className="welcome-actions welcome-media-actions"><Button variant="outline" onPress={() => goTo(4)}><ArrowLeft size={16} />Volver</Button><Button variant="ghost" isDisabled={busy} onPress={() => void next(true)}>Omitir</Button><Button variant="primary" isDisabled={busy} onPress={() => void next()}>{busy ? "Guardando" : "Terminar"}<ArrowRight size={16} /></Button></div>
    </div>}
  </div>;

  return <>
    <JourneyProgress steps={steps} step={progressStep} available={steps.map((_, index) => stepToStage[index] <= furthest)} onNavigate={(index) => goTo(stepToStage[index])} />
    <div className={`welcome-stage ${simple ? "welcome-stage-simple" : ""}`} data-fading={transitioning || leaving} aria-busy={transitioning || busy}>
      {simple ? content : <Card className="welcome-bento">{content}</Card>}
    </div>
    {cropSource && <ImageCropDialog
      file={cropSource.file}
      kind={cropSource.kind}
      onCancel={() => setCropSource(null)}
      onCropped={(file) => {
        if (cropSource.kind === "avatar") setAvatar(file);
        else setBanner(file);
        setCropSource(null);
      }}
    />}
  </>;
}
