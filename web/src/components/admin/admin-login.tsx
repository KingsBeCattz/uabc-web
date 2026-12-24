"use client";

import { useEffect, useState } from "react";
import { Button, InputOTP, Typography } from "@heroui/react";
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
      if (!response.ok) throw new Error(next.error ?? "Código incorrecto");
      play("success", { theme: "bubble", emphasis: "subtle" });
      onReady();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Código incorrecto");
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

  const setup = Boolean(payload?.setup && payload.qr && payload.secret);

  return <div className="admin-login" data-setup={setup || undefined}>
    <div className="admin-login-stage">
      <img src="/uabc-icon-green.svg" alt="UABC.app" />
      {setup ? <>
        <div className="admin-login-qr" aria-hidden="true" dangerouslySetInnerHTML={{ __html: payload?.qr ?? "" }} />
        <div className="admin-login-secret">
          <span>{payload?.secret}</span>
          <Button size="sm" variant="ghost" onPress={() => void copySecret()}>{copied ? "Copiada" : "Copiar"}</Button>
        </div>
      </> : null}
      {!payload ? <Typography>Cargando</Typography> : <InputOTP
        autoFocus
        isDisabled={busy}
        isInvalid={Boolean(error)}
        maxLength={6}
        inputMode="numeric"
        value={code}
        onChange={(value) => { setCode(value); setError(""); }}
        onComplete={(value) => void submit(value)}
      >
        <InputOTP.Group>
          {Array.from({ length: 6 }, (_, index) => <InputOTP.Slot index={index} key={index} />)}
        </InputOTP.Group>
      </InputOTP>}
      {error ? <p className="admin-error" role="alert">{error}</p> : null}
    </div>
  </div>;
}
