"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button, Card, FieldError, Form, Input, Label, ProgressBar, TextField, Typography } from "@heroui/react";

export function WelcomeForm() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [campus, setCampus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (step === 0) {
      if (name.trim().length < 2) { setError("Escribe tu nombre."); return; }
      setStep(1);
      return;
    }
    if (!campus) { setError("Elige tu campus."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, campus }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "No pudimos guardar tu perfil.");
      setLeaving(true);
      setTimeout(() => { router.push("/dashboard"); router.refresh(); }, 340);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos guardar tu perfil."); setBusy(false); }
  }

  return <div className="welcome-stage" data-leaving={leaving}>
    <ProgressBar aria-label="Progreso del registro" maxValue={2} value={step + 1} className="welcome-progress"><Label>Paso {step + 1} de 2 · {step === 0 ? "Tu nombre" : "Tu campus"}</Label><ProgressBar.Track><ProgressBar.Fill /></ProgressBar.Track></ProgressBar>
    <div className="welcome-checkpoints" aria-hidden="true"><span className="is-complete">Nombre</span><span className={step === 1 ? "is-complete" : ""}>Campus</span></div>
    <Card className="welcome-bento">
      <Typography type="body-sm" color="muted">Tu espacio en UABC.app</Typography>
      <Typography type="h1">{step === 0 ? "¿Cómo te llamas?" : "¿En qué campus estudias?"}</Typography>
      <Form onSubmit={submit} className="welcome-form" validationBehavior="aria" key={step}>
        {step === 0 ? <TextField isInvalid={Boolean(error)}><Label>Nombre</Label><Input autoFocus autoComplete="name" maxLength={80} onChange={(event) => { setName(event.target.value); setError(""); }} placeholder="Tu nombre" required value={name} /><FieldError>{error}</FieldError></TextField> : <fieldset className="welcome-campus"><legend>Campus</legend>{["Tijuana", "Mexicali", "Ensenada"].map((item) => <label key={item} className={campus === item ? "is-selected" : ""}><input checked={campus === item} name="campus" onChange={() => { setCampus(item); setError(""); }} type="radio" value={item} />{item}</label>)}{error && <span className="auth-field-error">{error}</span>}</fieldset>}
        <div className="welcome-actions">{step === 1 && <Button onPress={() => setStep(0)} variant="secondary"><ArrowLeft size={16} />Volver</Button>}<Button type="submit" isDisabled={busy} variant="primary">{busy ? "Guardando" : step === 0 ? "Continuar" : "Terminar"}<ArrowRight size={16} /></Button></div>
      </Form>
    </Card>
  </div>;
}
