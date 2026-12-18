"use client";

import { useEffect, useState } from "react";

type Sample = { component: string; total: number; successful: number; last_checked: string; latest_ok: number };
type Health = {
  web: "ok"; database: "ok" | "error"; media: "ok" | "error"; cimaInteractions: "ok" | "error";
  samples: Sample[]; shard: { last_seen: string; guild_count: number } | null; checkedAt: string;
};

const components = [
  { key: "web", name: "Sitio y API", detail: "uabc.app" },
  { key: "database", name: "Base de datos", detail: "Cloudflare D1" },
  { key: "media", name: "Archivos", detail: "Cloudflare R2" },
  { key: "cimaInteractions", name: "Interacciones de Cima", detail: "Cloudflare Worker" },
  { key: "images", name: "Imágenes optimizadas", detail: "Entrega de imágenes" },
  { key: "optimizer", name: "Generador de horarios", detail: "Worker y Container" },
  { key: "cimaBot", name: "Cima · shard 0", detail: "Conexión con Discord" },
] as const;

function rate(sample: Sample | undefined) {
  if (!sample?.total) return "—";
  return `${(100 * sample.successful / sample.total).toLocaleString("es-MX", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;
}

export function ServiceStatus() {
  const [health, setHealth] = useState<Health | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    async function check() {
      try {
        const response = await fetch("/api/status", { cache: "no-store" });
        if (!response.ok) throw new Error("Status unavailable");
        const data = await response.json() as Health;
        if (active) { setHealth(data); setFailed(false); }
      } catch { if (active) setFailed(true); }
    }
    void check();
    const timer = window.setInterval(() => void check(), 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const samples = new Map((health?.samples ?? []).map((sample) => [sample.component, sample]));
  const current = components.map(({ key }) => {
    if (failed || !health) return "unknown";
    if (key === "cimaBot") return health.shard && Date.now() - new Date(health.shard.last_seen).getTime() < 150_000 ? "ok" : "offline";
    if (key === "images" || key === "optimizer") return samples.get(key)?.latest_ok === 1 ? "ok" : samples.has(key) ? "error" : "unknown";
    return health[key] === "ok" ? "ok" : "error";
  });
  const online = current.filter((state) => state === "ok").length;
  const unavailable = current.filter((state) => state === "error" || state === "offline").length;
  const status = failed ? "No se pudo consultar el estado" : unavailable ? `${unavailable} ${unavailable === 1 ? "servicio sin respuesta" : "servicios sin respuesta"}` : "Estado de los servicios";

  return (
    <section className="phantom-uptime" aria-live="polite">
      <div className="phantom-uptime-overview" data-state={unavailable ? "error" : "ok"}>
        <span className="phantom-uptime-overview-icon" aria-hidden="true" />
        <div><h2>{status}</h2><p>{health ? `Última lectura ${new Date(health.checkedAt).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}` : "Esperando la primera lectura"}</p></div>
        <span className="phantom-uptime-overview-count">{online}/{current.length} con respuesta</span>
      </div>

      <div className="phantom-uptime-list">
        <div className="phantom-uptime-heading"><h2>Servicios</h2><span>Comprobaciones de los últimos 30 días</span></div>
        {components.map(({ key, name, detail }, index) => {
          const sample = samples.get(key);
          return (
            <div className="phantom-uptime-row" key={key}>
              <span className="phantom-uptime-dot" data-state={current[index]} aria-hidden="true" />
              <div className="phantom-uptime-component">
                <strong>{name}</strong><span>{detail}{sample ? ` · ${sample.successful} de ${sample.total} comprobaciones` : " · Sin muestras todavía"}</span>
              </div>
              <div className="phantom-uptime-rate"><strong>{rate(sample)}</strong><span>éxito</span></div>
            </div>
          );
        })}
        <div className="phantom-uptime-row phantom-uptime-future"><span className="phantom-uptime-dot" data-state="offline" /><div className="phantom-uptime-component"><strong>Cima · shard 1</strong><span>Bot adicional · aún sin desplegar</span></div><span className="phantom-uptime-offline">Offline</span></div>
        <div className="phantom-uptime-row phantom-uptime-future"><span className="phantom-uptime-dot" data-state="offline" /><div className="phantom-uptime-component"><strong>Asistente · shard 2</strong><span>Integración futura · aún sin desplegar</span></div><span className="phantom-uptime-offline">Offline</span></div>
      </div>
      <p className="phantom-uptime-footnote">Los porcentajes representan comprobaciones exitosas registradas por la sonda cada diez minutos durante los últimos 30 días. Un guion indica que aún no hay muestras. La conexión del bot se considera activa si envió una señal en los últimos dos minutos y medio.</p>
    </section>
  );
}
