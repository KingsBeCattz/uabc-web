"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarDays, GraduationCap, MessageSquare, Newspaper, RefreshCw } from "lucide-react";
import { Button, Card, CloseButton, Form, Input, Tabs, Typography } from "@heroui/react";
import { play } from "cuelume";

type Mode = "login" | "register";

const accountBenefits = [
  { icon: Newspaper, text: "Ver tu feed y las novedades del campus" },
  { icon: GraduationCap, text: "Consultar profesores y sus reseñas" },
  { icon: CalendarDays, text: "Crear y guardar tus horarios" },
  { icon: RefreshCw, text: "Cambiar grupos y recalcular tu semana" },
  { icon: MessageSquare, text: "Compartir tus reseñas" },
];

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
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

  function renderBento(currentMode: Mode) {
    return (
      <Card className="auth-bento">
        <section className="auth-bento-main">
          <img className="auth-bento-logo" src="/uabc-app-logo-white.png" alt="UABC.app" width="2020" height="778" />
          <Typography type="h1">{currentMode === "login" ? "Entra a tu cuenta" : "Crea tu cuenta"}</Typography>
          <Form className="auth-bento-form" onSubmit={submit}>
            {currentMode === "register" && <label>Nombre<Input autoComplete="name" data-cuelume-type="" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} placeholder="Tu nombre" /></label>}
            <label>Correo<Input type="email" autoComplete="email" data-cuelume-type="" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="tu@correo.com" /></label>
            <label>Contraseña<Input type="password" autoComplete={currentMode === "register" ? "new-password" : "current-password"} data-cuelume-type="" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={currentMode === "register" ? 8 : undefined} placeholder="Tu contraseña" /></label>
            {error && <p className="auth-bento-error" role="alert">{error}</p>}
            <Button className="auth-bento-submit" data-cuelume-tap="" isDisabled={busy} type="submit" variant="primary">
              {busy ? "Un momento" : currentMode === "register" ? "Registrarme" : "Entrar"}
              <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </Form>
          <p className="auth-bento-terms">Al hacer clic en {currentMode === "register" ? "Registrarme" : "Entrar"}, aceptas los términos y condiciones y el aviso de privacidad.</p>
        </section>

        <aside className="auth-bento-aside">
          <CloseButton aria-label="Cerrar acceso" className="auth-bento-close" data-cuelume-close="" onPress={() => router.push("/")} />
          <Typography type="body-sm">Tu espacio en UABC.app</Typography>
          <Typography type="body-sm" color="muted">Con tu cuenta puedes:</Typography>
          <ul className="auth-bento-benefits">
            {accountBenefits.map(({ icon: Icon, text }) => <li key={text}><Icon aria-hidden="true" size={18} strokeWidth={1.7} /><span>{text}</span></li>)}
          </ul>
        </aside>
      </Card>
    );
  }

  return (
    <div className="auth-stage">
      <Tabs className="auth-mode-tabs" selectedKey={mode} onSelectionChange={(key) => { setMode(key as Mode); setError(""); }}>
        <Tabs.ListContainer><Tabs.List aria-label="Acceso a UABC.app">
          <Tabs.Tab id="login">Entrar<Tabs.Indicator /></Tabs.Tab>
          <Tabs.Tab id="register">Registrarte<Tabs.Indicator /></Tabs.Tab>
        </Tabs.List></Tabs.ListContainer>
        <Tabs.Panel id="login">{renderBento("login")}</Tabs.Panel>
        <Tabs.Panel id="register">{renderBento("register")}</Tabs.Panel>
      </Tabs>
    </div>
  );
}
