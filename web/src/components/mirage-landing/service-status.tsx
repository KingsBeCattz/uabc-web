"use client";

import { useEffect, useState } from "react";

type Health = { web: "ok"; database: "ok" | "error"; checkedAt: string };

export function ServiceStatus() {
  const [health, setHealth] = useState<Health | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    async function check() {
      try {
        const response = await fetch("/api/status", { cache: "no-store" });
        const data = await response.json() as Health;
        if (active) { setHealth(data); setFailed(false); }
      } catch {
        if (active) { setHealth(null); setFailed(true); }
      }
    }
    void check();
    const timer = window.setInterval(() => void check(), 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const web = failed ? "No se pudo comprobar" : health ? "Disponible" : "Comprobando";
  const database = failed ? "No se pudo comprobar" : health?.database === "ok" ? "Disponible" : health?.database === "error" ? "Con incidencias" : "Comprobando";

  return (
    <section className="phantom-status-panel" aria-live="polite">
      <div className="phantom-status-panel-heading"><h2>Servicios</h2><span>Comprobación en vivo</span></div>
      <div className="phantom-status-row"><span>Sitio web</span><strong data-state={failed ? "error" : health ? "ok" : "pending"}><i />{web}</strong></div>
      <div className="phantom-status-row"><span>Base de datos</span><strong data-state={failed || health?.database === "error" ? "error" : health ? "ok" : "pending"}><i />{database}</strong></div>
      {health && <p className="phantom-status-timestamp">Última comprobación: {new Date(health.checkedAt).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}</p>}
    </section>
  );
}
