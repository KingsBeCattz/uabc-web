"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button, Card, Input, Typography } from "@heroui/react";
import { play } from "cuelume";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, password }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "No pudimos continuar.");
      play("success", { theme: "bubble", emphasis: "subtle" });
      router.push(next);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos continuar.");
      play("error", { theme: "bubble", emphasis: "subtle" });
    } finally { setBusy(false); }
  }

  return <div className="auth-layout"><div className="auth-copy"><Typography type="body-sm" color="muted">Tu espacio en ruta</Typography><Typography type="h1">Tus materias. Tus horarios.</Typography><Typography type="body-sm" color="muted">Guarda tus combinaciones y comparte tu experiencia con profesores de la oferta UABC.</Typography><div className="auth-steps"><span>01 · Elige materias</span><span>02 · Ajusta tus horas</span><span>03 · Guarda tu horario</span></div></div><Card className="auth-card"><div className="auth-tabs" role="tablist" aria-label="Acceso"><button type="button" role="tab" data-cuelume-select="" aria-selected={mode === "register"} onClick={() => { setMode("register"); setError(""); }}>Crear cuenta</button><button type="button" role="tab" data-cuelume-select="" aria-selected={mode === "login"} onClick={() => { setMode("login"); setError(""); }}>Iniciar sesión</button></div><form onSubmit={(event) => void submit(event)}><Typography type="h3">{mode === "register" ? "Crea tu cuenta" : "Continúa con tu cuenta"}</Typography>{mode === "register" && <label>Nombre<Input autoComplete="name" data-cuelume-type="" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} placeholder="Tu nombre" /></label>}<label>Correo<Input type="email" autoComplete="email" data-cuelume-type="" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="tu@correo.com" /></label><label>Contraseña<Input type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={mode === "register" ? 8 : undefined} placeholder="Mínimo 8 caracteres" /></label>{error && <p className="auth-error" role="alert">{error}</p>}<Button variant="primary" type="submit" data-cuelume-tap="" isDisabled={busy} className="auth-submit">{busy ? "Un momento" : mode === "register" ? "Crear cuenta" : "Entrar"}<ArrowRight size={17} aria-hidden="true" /></Button><p className="auth-note">Cuenta local para este MVP. El correo todavía no se verifica con UABC.</p></form></Card></div>;
}
