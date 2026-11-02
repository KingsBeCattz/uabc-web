"use client";

import { useEffect, type ReactNode } from "react";
import { bind, play, setEnabled, setTheme, setVolume } from "cuelume";

const interactiveSelector = 'button, a, [role="button"], [role="tab"], [role="option"], [role="menuitem"], [role="switch"], [role="checkbox"]';
const cuelumeSelector = '[data-cuelume-tap], [data-cuelume-type], [data-cuelume-select], [data-cuelume-toggle], [data-cuelume-open], [data-cuelume-close], [data-cuelume-navigate]';
function SoundBindings() {
  useEffect(() => {
    setTheme("bubble");
    setVolume(0.16);
    setEnabled(true);
    const unbind = bind();

    // HeroUI also renders controls in portals; one delegated listener covers them.
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || target.closest("[data-cuelume-skip], " + cuelumeSelector)) return;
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

  return null;
}

export function AudioFeedback({ children }: { children: ReactNode }) {
  return <>{children}<SoundBindings /></>;
}
