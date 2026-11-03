"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button, Card, FieldError, Form, Input, Label, TextField, Typography } from "@heroui/react";
import { JourneyProgress } from "@/components/journey-progress";

const steps = ["Inicio", "Nombre"] as const;

export function WelcomeForm() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim().length < 2) { setError("Escribe tu nombre."); return; }
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "No pudimos guardar tu perfil.");
      setLeaving(true);
      setTimeout(() => { router.push("/dashboard"); router.refresh(); }, 340);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos guardar tu perfil."); setBusy(false); }
  }

  return <>
    <JourneyProgress steps={steps} step={step} available={[true, true]} onNavigate={(index) => setStep(index)} />
    <div className="welcome-stage" data-leaving={leaving}>
    <Card className="welcome-bento">
      <Typography type="body-sm" color="muted">Tu espacio en UABC.app</Typography>
      {step === 0 ? <>
        <Typography type="h1">Bienvenido a UABC.app</Typography>
        <Button variant="primary" onPress={() => setStep(1)}>Continuar <ArrowRight size={16} /></Button>
      </> : <>
        <Typography type="h1">¿Cómo te llamas?</Typography>
        <Form onSubmit={submit} className="welcome-form" validationBehavior="aria">
          <TextField isInvalid={Boolean(error)}><Label>Nombre</Label><Input autoFocus autoComplete="name" maxLength={80} onChange={(event) => { setName(event.target.value); setError(""); }} placeholder="Tu nombre" required value={name} /><FieldError>{error}</FieldError></TextField>
          <div className="welcome-actions"><Button onPress={() => setStep(0)} variant="secondary"><ArrowLeft size={16} />Volver</Button><Button type="submit" isDisabled={busy} variant="primary">{busy ? "Guardando" : "Terminar"}<ArrowRight size={16} /></Button></div>
        </Form>
      </>}
    </Card>
    </div>
  </>;
}
