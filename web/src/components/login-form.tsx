"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, GraduationCap, MessageSquare, Newspaper, RefreshCw } from "lucide-react";
import { Button, Card, CloseButton, FieldError, Form, Input, InputOTP, Label, TextField, Typography } from "@heroui/react";
import { play } from "cuelume";
import {
  registrationEmailDomain,
  registrationEmailError,
  registrationEmailFromLocal,
  sanitizeRegistrationLocal,
} from "@/lib/registration-email";

type Mode = "login" | "register";
type Step = 0 | 1 | 2 | 3;

const accountBenefits = [
  { icon: Newspaper, text: "Ver tu feed y las novedades del campus" },
  { icon: GraduationCap, text: "Consultar profesores y sus reseñas" },
  { icon: CalendarDays, text: "Crear y guardar tus horarios" },
  { icon: RefreshCw, text: "Cambiar grupos y recalcular tu semana" },
  { icon: MessageSquare, text: "Compartir tus reseñas" },
];

export function LoginForm({ initialMode = "login", next, showLocalAdmin = false }: { initialMode?: Mode; next: string; showLocalAdmin?: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [step, setStep] = useState<Step>(0);
  const [leaving, setLeaving] = useState(false);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [transitionKind, setTransitionKind] = useState<"step" | "mode">("step");
  const [targetMode, setTargetMode] = useState<Mode | null>(null);
  const transitionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const otpVerifying = useRef(false);
  const [email, setEmail] = useState("");
  const [emailLocal, setEmailLocal] = useState("");
  const [otp, setOtp] = useState("");
  const [devCode, setDevCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [completing, setCompleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [adminError, setAdminError] = useState("");
  const registerEmail = registrationEmailFromLocal(emailLocal);
  const authEmail = mode === "register" ? registerEmail : email.trim().toLowerCase();

  useEffect(() => () => {
    if (transitionTimer.current) clearTimeout(transitionTimer.current);
  }, []);

  function changeMode(nextMode: Mode) {
    if (nextMode === (targetMode ?? mode) || busy) return;
    if (transitionTimer.current) clearTimeout(transitionTimer.current);
    setTargetMode(nextMode);
    setOtp("");
    setDevCode("");
    setTransitionKind("mode");
    setDirection(nextMode === "register" ? "forward" : "back");
    play("select", { theme: "bubble", emphasis: "subtle" });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setMode(nextMode);
      setStep(0);
      setError("");
      setTargetMode(null);
      setLeaving(false);
      return;
    }
    setLeaving(true);
    transitionTimer.current = setTimeout(() => {
      setMode(nextMode);
      setStep(0);
      setError("");
      setTargetMode(null);
      setLeaving(false);
      transitionTimer.current = null;
    }, 220);
  }

  function changeStep(nextStep: Step) {
    if (leaving) return;
    setTransitionKind("step");
    setDirection(nextStep > step ? "forward" : "back");
    setError("");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStep(nextStep);
      return;
    }
    setLeaving(true);
    transitionTimer.current = setTimeout(() => {
      setStep(nextStep);
      setLeaving(false);
      transitionTimer.current = null;
    }, 170);
  }

  async function verifyOtp(code: string) {
    if (otpVerifying.current || leaving || mode !== "register" || step !== 1) return;
    otpVerifying.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/otp/verify", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: authEmail, code }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Código incorrecto.");
      changeStep(2);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Código incorrecto.");
      play("error", { theme: "bubble", emphasis: "subtle" });
    } finally {
      otpVerifying.current = false;
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || leaving) return;

    if (step === 0) {
      if (mode === "register") {
        const emailIssue = registrationEmailError(registerEmail);
        if (emailIssue) { setError(emailIssue); return; }
        setBusy(true);
        try {
          const response = await fetch("/api/auth/otp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: registerEmail }) });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error ?? "No pudimos generar el código.");
          setOtp("");
          setDevCode(payload.devCode ?? "");
          changeStep(1);
        } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos continuar."); }
        finally { setBusy(false); }
      } else {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
          setError(email.trim() ? "Escribe un correo válido." : "Escribe tu correo.");
          return;
        }
        changeStep(1);
      }
      return;
    }
    if (mode === "register" && step === 1) {
      return;
    }
    if (mode === "register" && step === 2) {
      if (password.length < 8) { setError("Usa al menos ocho caracteres."); return; }
      changeStep(3);
      return;
    }
    if (mode === "register" && password !== confirmation) { setError("Las contraseñas no coinciden."); return; }

    if (!password || (mode === "register" && password.length < 8)) {
      setError(mode === "register" ? "Usa al menos ocho caracteres." : "Escribe tu contraseña.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: authEmail, password }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "No pudimos continuar.");
      play("success", { theme: "bubble", emphasis: "subtle" });
      if (mode === "register") {
        setCompleting(true);
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.setTimeout(() => router.push("/bienvenida"), reducedMotion ? 0 : 400);
      } else {
        router.push(next);
        router.refresh();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos continuar.");
      play("error", { theme: "bubble", emphasis: "subtle" });
    } finally {
      setBusy(false);
    }
  }

  async function enterLocalAdmin() {
    if (busy || leaving) return;
    setBusy(true);
    setAdminError("");
    try {
      const response = await fetch("/api/auth/dev-admin", { method: "POST" });
      if (!response.ok) throw new Error("No pudimos abrir la cuenta admin local.");
      play("success", { theme: "bubble", emphasis: "subtle" });
      router.push("/dashboard");
      router.refresh();
    } catch (cause) {
      setAdminError(cause instanceof Error ? cause.message : "No pudimos continuar.");
      play("error", { theme: "bubble", emphasis: "subtle" });
    } finally {
      setBusy(false);
    }
  }

  const displayedMode = targetMode ?? mode;
  const isFinalStep = mode === "login" ? step === 1 : step === 3;
  const heading = step === 0 ? mode === "register" ? "Crea tu cuenta" : "Entra a tu cuenta" : mode === "register" && step === 1 ? "Verifica tu correo" : mode === "register" && step === 3 ? "Confirma tu contraseña" : "Tu contraseña";

  return <>
    <div className="auth-stage" data-completing={completing ? "true" : "false"}>
      <div className="auth-mode-switch" data-mode={displayedMode} role="tablist" aria-label="Acceso a UABC.app" onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const nextMode = displayedMode === "login" ? "register" : "login";
        changeMode(nextMode);
        document.getElementById(`auth-tab-${nextMode}`)?.focus();
      }}>
        <button aria-controls="auth-mode-panel" aria-selected={displayedMode === "login"} data-cuelume-skip="" id="auth-tab-login" onClick={() => changeMode("login")} role="tab" tabIndex={displayedMode === "login" ? 0 : -1} type="button">Entrar</button>
        <button aria-controls="auth-mode-panel" aria-selected={displayedMode === "register"} data-cuelume-skip="" id="auth-tab-register" onClick={() => changeMode("register")} role="tab" tabIndex={displayedMode === "register" ? 0 : -1} type="button">Registrarte</button>
      </div>
      <div aria-labelledby={mode === "login" ? "auth-tab-login" : "auth-tab-register"} id="auth-mode-panel" role="tabpanel">
        <Card className="auth-bento">
          <section className="auth-bento-main" data-transition-kind={transitionKind} data-leaving={leaving ? "true" : "false"}>
            <img className="auth-bento-logo" src="/uabc-app-logo-white.png" alt="UABC.app" width="2020" height="778" />
            <div className="auth-bento-step-viewport" data-direction={direction} data-leaving={leaving ? "true" : "false"} data-transition-kind={transitionKind}>
              <div className="auth-bento-step" key={`${mode}-${step}`}>
                <Typography type="h1">{heading}</Typography>
                {step > 0 && <button className="auth-step-back" data-cuelume-close="" onClick={() => changeStep((step - 1) as Step)} type="button"><ArrowLeft size={14} aria-hidden="true" />{step === 1 ? authEmail : "Volver"}</button>}
                <Form className="auth-bento-form" validationBehavior="aria" onSubmit={submit}>
                  {step === 0 && mode === "register" && <TextField isInvalid={Boolean(error)} name="email-local"><Label>Correo institucional</Label><div className="auth-email-combo"><Input aria-label="Nombre de tu correo UABC" autoComplete="username" autoFocus data-cuelume-type="" inputMode="email" onChange={(event) => { setEmailLocal(sanitizeRegistrationLocal(event.target.value)); setError(""); }} placeholder="tu.nombre" required type="text" value={emailLocal} /><span className="auth-email-suffix" aria-hidden="true">@{registrationEmailDomain}</span></div><FieldError>{error}</FieldError></TextField>}
                  {step === 0 && mode === "login" && <TextField isInvalid={Boolean(error)}><Label>Correo</Label><Input autoComplete="email" autoFocus data-cuelume-type="" onChange={(event) => { setEmail(event.target.value); setError(""); }} placeholder="tu@correo.com" required type="email" value={email} /><FieldError>{error}</FieldError></TextField>}
                  {mode === "register" && step === 1 && <div className="auth-otp-field"><Label>Código de seis dígitos</Label><InputOTP autoFocus isDisabled={busy} isInvalid={Boolean(error)} maxLength={6} pattern="^[0-9]+$" inputMode="numeric" onChange={(value) => { setOtp(value); setError(""); }} onComplete={(value) => void verifyOtp(value)} value={otp}><InputOTP.Group>{Array.from({ length: 6 }, (_, index) => <InputOTP.Slot index={index} key={index} />)}</InputOTP.Group></InputOTP>{devCode && <span className="auth-dev-code">Código de prueba local: <strong>{devCode}</strong></span>}{error && <span className="auth-field-error" role="alert">{error}</span>}</div>}
                  {(mode === "login" && step === 1 || mode === "register" && step === 2) && <TextField isInvalid={Boolean(error)}><Label>Contraseña</Label><Input autoComplete={mode === "register" ? "new-password" : "current-password"} autoFocus data-cuelume-type="" minLength={mode === "register" ? 8 : undefined} onChange={(event) => { setPassword(event.target.value); setError(""); }} placeholder="Tu contraseña" required type="password" value={password} /><FieldError>{error}</FieldError></TextField>}
                  {mode === "register" && step === 3 && <TextField isInvalid={Boolean(error)}><Label>Repite tu contraseña</Label><Input autoComplete="new-password" autoFocus data-cuelume-type="" onChange={(event) => { setConfirmation(event.target.value); setError(""); }} placeholder="Confirma tu contraseña" required type="password" value={confirmation} /><FieldError>{error}</FieldError></TextField>}
                  {!(mode === "register" && step === 1) && <Button className="auth-bento-submit" data-cuelume-tap="" isDisabled={busy || leaving} type="submit" variant="primary">
                    {busy ? "Un momento" : isFinalStep ? mode === "register" ? "Registrarme" : "Entrar" : "Continuar"}
                    <ArrowRight size={16} aria-hidden="true" />
                  </Button>}
                </Form>
                {showLocalAdmin && mode === "register" && step === 0 && <div className="auth-local-admin">
                  <Button data-cuelume-tap="" isDisabled={busy || leaving} onPress={() => void enterLocalAdmin()} variant="outline">Entrar como admin <ArrowRight size={16} aria-hidden="true" /></Button>
                  {adminError && <span className="auth-field-error" role="alert">{adminError}</span>}
                </div>}
              </div>
            </div>
            <p className="auth-bento-terms" key={mode}>Al hacer clic en {mode === "register" ? "Registrarme" : "Entrar"}, aceptas los términos y condiciones y el aviso de privacidad.</p>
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
      </div>
    </div>
  </>;
}
