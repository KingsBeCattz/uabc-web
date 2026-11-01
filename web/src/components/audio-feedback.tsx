"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { bind, play, setEnabled, setTheme, setVolume, unlock } from "cuelume";

const interactiveSelector = 'button, a, [role="button"], [role="tab"], [role="option"], [role="menuitem"], [role="switch"], [role="checkbox"]';
const cuelumeSelector = '[data-cuelume-tap], [data-cuelume-type], [data-cuelume-select], [data-cuelume-toggle], [data-cuelume-open], [data-cuelume-close], [data-cuelume-navigate]';
const soundPreferenceKey = "ruta-sound-enabled";

function SoundControls() {
  const [soundOn, setSoundOn] = useState(true);

  useEffect(() => {
    setTheme("bubble");
    setVolume(0.16);
    const enabled = window.localStorage.getItem(soundPreferenceKey) !== "false";
    setSoundOn(enabled);
    setEnabled(enabled);
    const unbind = bind();

    // HeroUI also renders controls in portals; one delegated listener covers them.
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || target.closest("[data-audio-toggle], [data-cuelume-skip], " + cuelumeSelector)) return;
      const control = target.closest(interactiveSelector);
      if (!control || control.matches(":disabled, [aria-disabled='true']")) return;
      const label = `${control.getAttribute("aria-label") ?? ""} ${control.textContent ?? ""}`.trim();
      if (/^(volver|cancelar|cerrar|quitar|eliminar)/i.test(label)) play("close", { theme: "bubble", emphasis: "subtle" });
      else if (control.matches('[role="tab"], [role="option"], [role="menuitem"]')) play("select", { theme: "bubble", emphasis: "subtle" });
      else if (control.matches('[role="switch"], [role="checkbox"]')) play("toggle", { theme: "bubble", emphasis: "subtle" });
      else play("tap", { theme: "bubble", emphasis: "subtle" });
    };
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      unbind();
    };
  }, []);

  async function toggleSound() {
    const next = !soundOn;
    setEnabled(next);
    setSoundOn(next);
    window.localStorage.setItem(soundPreferenceKey, String(next));
    if (next && await unlock()) play("toggle", { theme: "bubble", emphasis: "subtle" });
  }

  return <button type="button" className="audio-toggle" data-audio-toggle aria-label={soundOn ? "Silenciar efectos de sonido" : "Activar efectos de sonido"} aria-pressed={soundOn} onClick={() => void toggleSound()}>
    {soundOn ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
    <span>{soundOn ? "Sonido" : "Silencio"}</span>
  </button>;
}

export function AudioFeedback({ children }: { children: ReactNode }) {
  return <>{children}<SoundControls /></>;
}
