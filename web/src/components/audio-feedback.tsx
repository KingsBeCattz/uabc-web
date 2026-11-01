"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { playSound, SoundProvider, useSoundEnabled } from "react-sounds";

const interactiveSelector = 'button, a, [role="button"], [role="tab"], [role="option"], [role="menuitem"], [role="switch"], [role="checkbox"]';
const preloadedSounds = ["ui/button_soft", "ui/item_select", "ui/submit"];

function SoundControls() {
  const [enabled, setEnabled] = useSoundEnabled();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    let lastPlayed = 0;
    const play = (name: string, volume = 0.12) => {
      const now = performance.now();
      if (now - lastPlayed < 90) return;
      lastPlayed = now;
      void playSound(name, { volume }).catch(() => {});
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || target.closest("[data-audio-toggle]")) return;
      const control = target.closest(interactiveSelector);
      if (!control || control.matches(":disabled, [aria-disabled='true']")) return;
      const explicit = control.getAttribute("data-audio-sound");
      if (explicit === "none") return;
      if (explicit) { play(explicit); return; }
      const role = control.getAttribute("role");
      if (role === "switch" || role === "checkbox") play(control.getAttribute("aria-checked") === "true" ? "ui/toggle_off" : "ui/toggle_on");
      else if (role === "option" || role === "tab" || role === "menuitem") play("ui/item_select");
      else play("ui/button_soft");
    };
    const onFocus = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof Element && target.matches('input:not([type="range"]), textarea, [role="combobox"]')) play("ui/input_focus", 0.08);
    };
    const onPointerUp = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest('[role="slider"]')) play("ui/item_select", 0.1);
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("focusin", onFocus, true);
    document.addEventListener("pointerup", onPointerUp, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("focusin", onFocus, true);
      document.removeEventListener("pointerup", onPointerUp, true);
    };
  }, []);

  const soundOn = mounted ? enabled : true;
  return <button type="button" className="audio-toggle" data-audio-toggle aria-label={soundOn ? "Silenciar efectos de sonido" : "Activar efectos de sonido"} aria-pressed={soundOn} onClick={() => {
    setEnabled(!enabled);
    if (!enabled) void playSound("ui/toggle_on", { volume: 0.14 }).catch(() => {});
  }}>
    {soundOn ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
    <span>{soundOn ? "Sonido" : "Silencio"}</span>
  </button>;
}

export function AudioFeedback({ children }: { children: ReactNode }) {
  return <SoundProvider preload={preloadedSounds}>
    {children}
    <SoundControls />
  </SoundProvider>;
}
