"use client";

import { useEffect, useState } from "react";

type State = "ok" | "error" | "pending" | "unmonitored" | "unknown";
type Health = {
  web: "ok";
  database: "ok" | "error";
  media: "ok" | "error";
  cimaInteractions: "ok" | "error";
  checkedAt: string;
};

const components = [
  { name: "Sitio y API", detail: "UABC.app", key: "web" },
  { name: "Base de datos", detail: "Cloudflare D1", key: "database" },
  { name: "Archivos", detail: "Cloudflare R2", key: "media" },
  { name: "Endpoint HTTP de Cima", detail: "Cloudflare Worker", key: "cimaInteractions" },
] as const;

const unmonitored = [
  { name: "Generador de horarios", detail: "Worker y Container" },
  { name: "Caché e imágenes", detail: "Workers y Cloudflare Images" },
  { name: "Bot Cima", detail: "Conexión a Discord" },
] as const;

const HISTORY_KEY = "uabc-status-checks-v1";
const HISTORY_LIMIT = 36;

function readHistory(): Health[] {
  try {
    const stored = JSON.parse(window.localStorage.getItem(HISTORY_KEY) ?? "[]") as unknown;
    if (!Array.isArray(stored)) return [];
    return stored.filter((entry): entry is Health =>
      typeof entry === "object" && entry !== null &&
      typeof entry.checkedAt === "string" &&
      (entry.database === "ok" || entry.database === "error") &&
      (entry.media === "ok" || entry.media === "error") &&
      (entry.cimaInteractions === "ok" || entry.cimaInteractions === "error")
    ).slice(-HISTORY_LIMIT);
  } catch { return []; }
}

function StateLabel({ state }: { state: State }) {
  const label = state === "ok" ? "Operativo" : state === "error" ? "Con incidencias" : state === "pending" ? "Comprobando" : state === "unknown" ? "Sin datos" : "Sin comprobación en vivo";
  return <strong className="phantom-uptime-state" data-state={state}><i aria-hidden="true" />{label}</strong>;
}

export function ServiceStatus() {
  const [health, setHealth] = useState<Health | null>(null);
  const [failed, setFailed] = useState(false);
  const [history, setHistory] = useState<Health[]>([]);

  useEffect(() => {
    let active = true;
    setHistory(readHistory());
    async function check() {
      try {
        const response = await fetch("/api/status", { cache: "no-store" });
        if (!response.ok) throw new Error("Status check failed");
        const data = await response.json() as Health;
        if (active) {
          setHealth(data);
          setFailed(false);
          setHistory((previous) => {
            const next = [...previous, data].slice(-HISTORY_LIMIT);
            try { window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch { /* Storage is optional. */ }
            return next;
          });
        }
      } catch {
        if (active) { setHealth(null); setFailed(true); }
      }
    }
    void check();
    const timer = window.setInterval(() => void check(), 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const liveStates = components.map((component) => failed ? "unknown" as const : health ? health[component.key] : "pending" as const);
  const summary: State = liveStates.includes("error") ? "error" : liveStates.includes("unknown") ? "unknown" : liveStates.includes("pending") ? "pending" : "ok";

  return (
    <section className="phantom-uptime" aria-live="polite">
      <div className="phantom-uptime-overview" data-state={summary}>
        <span className="phantom-uptime-overview-icon" aria-hidden="true">{summary === "ok" ? "✓" : summary === "error" ? "!" : "·"}</span>
        <div>
          <h2>{summary === "ok" ? "Todos los servicios comprobados están operativos" : summary === "error" ? "Hay servicios con incidencias" : summary === "unknown" ? "No se pudo consultar el estado" : "Comprobando los servicios"}</h2>
          <p>Estado actual de UABC.app y las integraciones con una sonda disponible.</p>
        </div>
      </div>

      <div className="phantom-uptime-list">
        <div className="phantom-uptime-heading"><h2>Componentes</h2><span>Se actualiza cada minuto</span></div>
        {components.map((component, index) => (
          <div className="phantom-uptime-row" key={component.key}>
            <div className="phantom-uptime-component">
              <div className="phantom-uptime-component-heading"><strong>{component.name}</strong><span>{component.detail}</span></div>
              <div aria-label={`${component.name}: ${history.length} comprobaciones guardadas en este navegador`} className="phantom-uptime-bars">
                {Array.from({ length: HISTORY_LIMIT }, (_, position) => {
                  const sample = history[position - (HISTORY_LIMIT - history.length)];
                  const state = sample?.[component.key] ?? "unmonitored";
                  return <span data-state={state} key={position} title={sample ? `${new Date(sample.checkedAt).toLocaleString("es-MX")}: ${state === "ok" ? "Operativo" : "Con incidencias"}` : "Sin datos"} />;
                })}
              </div>
            </div>
            <StateLabel state={liveStates[index]} />
          </div>
        ))}
        {unmonitored.map((component) => (
          <div className="phantom-uptime-row" key={component.name}>
            <div><strong>{component.name}</strong><span>{component.detail}</span></div>
            <StateLabel state="unmonitored" />
          </div>
        ))}
      </div>
      <p className="phantom-uptime-footnote">{health ? `Última comprobación: ${new Date(health.checkedAt).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}` : "La comprobación en vivo se realiza al abrir esta página."} Las barras muestran las últimas comprobaciones guardadas en este navegador. Los espacios grises indican que no hay datos; aún no hay un historial global para calcular porcentajes de disponibilidad.</p>
    </section>
  );
}
