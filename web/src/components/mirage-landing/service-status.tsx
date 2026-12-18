"use client";

import { useEffect, useState } from "react";

type Sample = { component: string; total: number; successful: number; latest_ok: number };
type Bucket = { component: string; slot: number; successful: number; total: number };
type Health = {
  web: "ok"; database: "ok" | "error"; media: "ok" | "error";
  samples: Sample[]; history: Bucket[];
  shard: { last_seen: string; guild_count: number } | null; checkedAt: string;
};

const services = [
  { key: "web", name: "Sitio y API", detail: "uabc.app", metric: "uptime" },
  { key: "database", name: "Base de datos", detail: "Cloudflare D1", metric: "uptime" },
  { key: "media", name: "Archivos", detail: "Cloudflare R2", metric: "uptime" },
  { key: "images", name: "Imágenes", detail: "Entrega optimizada", metric: "uptime" },
  { key: "optimizer", name: "Generador de horarios", detail: "Worker y Container", metric: "success" },
  { key: "discord", name: "Discord", detail: "Shard 0 · Sparked Hosting", metric: "uptime" },
] as const;

const SLOT_COUNT = 60;
const SLOT_MS = 12 * 60 * 60 * 1000;

function percent(sample: Sample | undefined) {
  if (!sample?.total) return "—";
  return `${(sample.successful / sample.total * 100).toLocaleString("es-MX", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

export function ServiceStatus() {
  const [health, setHealth] = useState<Health | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const response = await fetch("/api/status", { cache: "no-store" });
        if (!response.ok) throw new Error("Status unavailable");
        const result = await response.json() as Health;
        if (active) { setHealth(result); setFailed(false); }
      } catch { if (active) setFailed(true); }
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const samples = new Map((health?.samples ?? []).map((sample) => [sample.component, sample]));
  const buckets = new Map((health?.history ?? []).map((bucket) => [`${bucket.component}:${bucket.slot}`, bucket]));
  const lastSlot = Math.floor(new Date(health?.checkedAt ?? 0).getTime() / SLOT_MS);
  const discordOnline = Boolean(health?.shard && Date.now() - new Date(health.shard.last_seen).getTime() < 150_000);
  const liveIssues = (health?.database === "error" ? 1 : 0) + (health?.media === "error" ? 1 : 0) +
    (samples.get("images")?.latest_ok === 0 ? 1 : 0) + (samples.get("optimizer")?.latest_ok === 0 ? 1 : 0) +
    (health && !discordOnline ? 1 : 0);

  return (
    <section className="phantom-uptime" aria-live="polite">
      <div className="phantom-uptime-overview" data-state={failed || liveIssues ? "error" : "ok"}>
        <span className="phantom-uptime-overview-icon" aria-hidden="true" />
        <div>
          <h2>{failed ? "No se pudo consultar el estado" : liveIssues ? "Hay servicios con incidencias" : "Estado de los servicios"}</h2>
          <p>{health ? `Actualizado ${new Date(health.checkedAt).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}` : "Esperando la primera lectura"}</p>
        </div>
      </div>

      <div className="phantom-uptime-list">
        <div className="phantom-uptime-heading"><h2>Servicios</h2><span>Últimos 30 días</span></div>
        {services.map((service) => {
          const sample = samples.get(service.key);
          const offline = service.key === "discord" ? !discordOnline : sample?.latest_ok === 0;
          return (
            <div className="phantom-uptime-service" key={service.key}>
              <div className="phantom-uptime-service-top">
                <span className="phantom-uptime-dot" data-state={offline ? "error" : sample ? "ok" : "unknown"} aria-hidden="true" />
                <div className="phantom-uptime-component"><strong>{service.name}</strong><span>{service.detail}</span></div>
                <div className="phantom-uptime-rate"><strong>{percent(sample)}</strong><span>{service.metric}</span></div>
              </div>
              <div className="phantom-uptime-bars" aria-label={`Historial de ${service.name} en intervalos de doce horas`}>
                {Array.from({ length: SLOT_COUNT }, (_, index) => {
                  const slot = lastSlot - SLOT_COUNT + index + 1;
                  const bucket = buckets.get(`${service.key}:${slot}`);
                  const state = !bucket ? "unknown" : bucket.successful === bucket.total ? "ok" : bucket.successful === 0 ? "error" : "partial";
                  return <span data-state={state} key={index} title={bucket ? `${new Date(slot * SLOT_MS).toLocaleDateString("es-MX")}: ${bucket.successful}/${bucket.total}` : "Sin datos"} />;
                })}
              </div>
            </div>
          );
        })}
        <div className="phantom-uptime-service phantom-uptime-future"><div className="phantom-uptime-service-top"><span className="phantom-uptime-dot" data-state="offline" /><div className="phantom-uptime-component"><strong>Discord · shard 1</strong><span>Bot adicional</span></div><span className="phantom-uptime-offline">Offline</span></div></div>
        <div className="phantom-uptime-service phantom-uptime-future"><div className="phantom-uptime-service-top"><span className="phantom-uptime-dot" data-state="offline" /><div className="phantom-uptime-component"><strong>Cima AI · shard 2</strong><span>Integración futura</span></div><span className="phantom-uptime-offline">Offline</span></div></div>
      </div>
      <p className="phantom-uptime-footnote">Cada barra representa doce horas. Verde: todas las comprobaciones respondieron. Amarillo: algunas fallaron. Rojo: ninguna respondió. Gris: todavía no hay datos. El generador muestra la tasa de solicitudes sintéticas completadas.</p>
    </section>
  );
}
