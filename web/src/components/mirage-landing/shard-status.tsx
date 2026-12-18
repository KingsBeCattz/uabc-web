"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Status = { shard?: { last_seen: string; guild_count: number } | null };

export function ShardStatus() {
  const [status, setStatus] = useState<Status | null>(null);
  useEffect(() => {
    let active = true;
    fetch("/api/status", { cache: "no-store" })
      .then((response) => response.ok ? response.json() as Promise<Status> : null)
      .then((data) => { if (active) setStatus(data); })
      .catch(() => { if (active) setStatus(null); });
    return () => { active = false; };
  }, []);
  const connected = Boolean(status?.shard && Date.now() - new Date(status.shard.last_seen).getTime() < 150_000);
  const shards = [
    { number: "00", name: "Discord", detail: connected ? `${status?.shard?.guild_count ?? 0} servidores conectados` : "Sin señal reciente del bot de Sparked Hosting", active: connected },
    { number: "01", name: "Discord · segundo bot", detail: "Reservado para una segunda conexión", active: false },
    { number: "02", name: "Cima AI", detail: "Shard previsto para una futura integración de IA", active: false },
  ];
  return (
    <div className="phantom-shards">
      <div className="phantom-shards-heading"><span>Shard</span><span>Servicio</span><span>Estado</span></div>
      {shards.map((shard) => (
        <div className="phantom-shard-row" key={shard.number}>
          <span className="phantom-shard-number">{shard.number}</span>
          <div><strong>{shard.name}</strong><span>{shard.detail}</span></div>
          <span className="phantom-shard-state" data-state={shard.active ? "online" : "offline"}><i aria-hidden="true" />{shard.active ? "Online" : "Offline"}</span>
        </div>
      ))}
      <p className="phantom-shards-note">El shard 00 aparece online solo cuando el bot envía una señal reciente. Consulta los demás servicios en <Link href="/status/uptime">Disponibilidad</Link>.</p>
    </div>
  );
}
