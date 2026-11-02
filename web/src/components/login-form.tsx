"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarDays, MessageSquare, RefreshCw } from "lucide-react";
import { Button, Card, Input, Typography } from "@heroui/react";
import { play } from "cuelume";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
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
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "No pudimos continuar.");
      play("success", { theme: "bubble", emphasis: "subtle" });
      router.push(next);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos continuar.");
      play("error", { theme: "bubble", emphasis: "subtle" });
    } finally {
      setBusy(false);
    }
  }

  function switchMode(nextMode: "login" | "register") {
    setMode(nextMode);
    setError("");
  }

  return (
    <Card className="auth-card auth-layout">
      <section className="auth-primary">
        <Link href="/" className="auth-logo" aria-label="UABC.app, inicio" data-cuelume-navigate="">
          <img src="/uabc-app-logo-white.png" alt="" width="2020" height="778" />
        </Link>

        <div className="auth-intro">
          <Typography type="h1">{mode === "login" ? "Bienvenido de nuevo." : "Crea tu cuenta."}</Typography>
          <Typography type="body-sm" color="muted">
            {mode === "login" ? "Entra para continuar con tus horarios y reseñas." : "Empieza a guardar horarios y compartir tus reseñas."}
          </Typography>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Acceso">
          <button id="auth-tab-login" type="button" role="tab" aria-selected={mode === "login"} aria-controls="auth-panel" data-cuelume-select="" onClick={() => switchMode("login")}>Iniciar sesión</button>
          <button id="auth-tab-register" type="button" role="tab" aria-selected={mode === "register"} aria-controls="auth-panel" data-cuelume-select="" onClick={() => switchMode("register")}>Crear cuenta</button>
        </div>

        <form id="auth-panel" role="tabpanel" aria-labelledby={mode === "login" ? "auth-tab-login" : "auth-tab-register"} onSubmit={(event) => void submit(event)}>
          {mode === "register" && <label>Nombre<Input autoComplete="name" data-cuelume-type="" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} placeholder="Tu nombre" /></label>}
          <label>Correo<Input type="email" autoComplete="email" data-cuelume-type="" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="tu@correo.com" /></label>
          <label>Contraseña<Input type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={mode === "register" ? 8 : undefined} placeholder="Tu contraseña" /></label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <Button variant="primary" type="submit" data-cuelume-tap="" isDisabled={busy} className="auth-submit">
            {busy ? "Un momento" : mode === "register" ? "Crear cuenta" : "Entrar"}
            <ArrowRight size={17} aria-hidden="true" />
          </Button>
          <p className="auth-note">Puedes usar cualquier correo; no necesitas una cuenta institucional.</p>
        </form>
      </section>

      <aside className="auth-aside">
        <div>
          <Typography type="body-sm" color="muted">Tu espacio en UABC.app</Typography>
          <Typography type="h2">Todo tu semestre, en un lugar.</Typography>
          <Typography type="body-sm" color="muted">Con tu cuenta puedes:</Typography>
          <ul className="auth-benefits">
            <li><CalendarDays size={20} strokeWidth={1.7} aria-hidden="true" /><span>Guardar tus horarios</span></li>
            <li><MessageSquare size={20} strokeWidth={1.7} aria-hidden="true" /><span>Compartir reseñas de profesores</span></li>
            <li><RefreshCw size={20} strokeWidth={1.7} aria-hidden="true" /><span>Retomar tus combinaciones</span></li>
          </ul>
        </div>
        <p>Proyecto independiente para estudiantes de UABC.</p>
      </aside>
    </Card>
  );
}
