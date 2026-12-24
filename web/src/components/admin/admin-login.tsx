"use client";

import { useEffect, useState } from "react";
import { Button, Card, InputOTP, Kbd, Label, Typography } from "@heroui/react";
import { play } from "cuelume";

type SessionPayload = {
  authenticated?: boolean;
  setup?: boolean;
  secret?: string;
  qr?: string;
  error?: string;
};

export function AdminLogin({ onReady }: { onReady: () => void }) {
  const [payload, setPayload] = useState<SessionPayload | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void fetch("/api/admin/session", { cache: "no-store" })
      .then((response) => response.json() as Promise<SessionPayload>)
      .then((next) => {
        if (next.authenticated) onReady();
        else setPayload(next);
      })
      .catch(() => setPayload({ setup: false }));
  }, [onReady]);

  async function submit(value: string) {
    if (value.length !== 6 || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: value }),
      });
      const next = await response.json() as SessionPayload;
      if (!response.ok) throw new Error(next.error ?? "Código incorrecto.");
      play("success", { theme: "bubble", emphasis: "subtle" });
      onReady();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Código incorrecto.");
      setCode("");
      play("error", { theme: "bubble", emphasis: "subtle" });
    } finally {
      setBusy(false);
    }
  }

  async function copySecret() {
    if (!payload?.secret) return;
    await navigator.clipboard.writeText(payload.secret.replace(/\s/g, ""));
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  if (!payload) return <div className="admin-login"><Typography>Cargando el panel…</Typography></div>;

  return <div className="admin-login">
    <Card className="admin-login-card">
      <section className="admin-login-main">
        <div className="admin-login-brand">
          <img src="/uabc-icon-green.svg" alt="UABC.app" />
          <Kbd>admin</Kbd>
        </div>
        <Typography type="h1">{payload.setup ? "Activa Google Authenticator" : "Entra al panel"}</Typography>
        <p>{payload.setup
          ? "Escanea el código o escribe la clave en Google Authenticator. El primer código correcto queda guardado y ya no se vuelve a mostrar."
          : "Escribe el código de 6 dígitos de Google Authenticator."}</p>
        {payload.setup && payload.qr && payload.secret ? <div className="admin-login-setup">
          <div className="admin-login-qr" aria-hidden="true" dangerouslySetInnerHTML={{ __html: payload.qr }} />
          <div>
            <strong>Clave de configuración</strong>
            <p>Si no puedes escanear, agrégala a mano en Google Authenticator.</p>
            <div className="admin-login-secret">
              <span>{payload.secret}</span>
              <Button size="sm" variant="outline" onPress={() => void copySecret()}>{copied ? "Copiada" : "Copiar"}</Button>
            </div>
          </div>
        </div> : null}
        <div className="admin-otp">
          <Label>Código de Google Authenticator</Label>
          <InputOTP autoFocus isDisabled={busy} isInvalid={Boolean(error)} maxLength={6} inputMode="numeric" value={code} onChange={(value) => { setCode(value); setError(""); }} onComplete={(value) => void submit(value)}>
            <InputOTP.Group>{Array.from({ length: 6 }, (_, index) => <InputOTP.Slot index={index} key={index} />)}</InputOTP.Group>
          </InputOTP>
          {error ? <p className="admin-error" role="alert">{error}</p> : null}
        </div>
        <div className="admin-login-actions">
          <Button variant="primary" isDisabled={busy || code.length !== 6} onPress={() => void submit(code)}>{busy ? "Comprobando" : "Entrar"}</Button>
        </div>
      </section>
      <aside className="admin-login-aside">
        <Typography type="body-sm">admin.uabc.app</Typography>
        <h2>Panel interno</h2>
        <p>Usuarios, actividad y los restaurantes que se agregan a mano en el mapa.</p>
        <ol>
          <li>Abre Google Authenticator</li>
          <li>Agrega una cuenta</li>
          <li>Escanea o escribe la clave</li>
          <li>Escribe los 6 dígitos</li>
        </ol>
      </aside>
    </Card>
  </div>;
}
