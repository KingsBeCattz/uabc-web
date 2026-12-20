"use client";

import { useEffect, useState } from "react";
import { levelFromXp, levelTone, type LevelSummary } from "@/lib/levels";

export function LevelBadge({ xp }: { xp: number }) {
  const level = levelFromXp(xp);
  return <span className="level-badge" data-level-tone={levelTone(level)} title={`Nivel ${level} · ${xp.toLocaleString("es-MX")} XP`}>{level}</span>;
}

export function LevelStatus({ initial }: { initial: LevelSummary }) {
  const [summary, setSummary] = useState(initial);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      void fetch("/api/levels/me", { cache: "no-store" }).then((response) => response.ok ? response.json() : null)
        .then((data) => { if (data?.level) setSummary(data.level); }).catch(() => {});
    };
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener("uabc:xp-updated", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("uabc:xp-updated", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, []);
  return <div className="dashboard-level-status" title={`${summary.xp.toLocaleString("es-MX")} XP acumulados`} aria-label={`Nivel ${summary.level}, ${summary.xp.toLocaleString("es-MX")} XP acumulados`}>
    <span className="dashboard-level-number">Nivel {summary.level}</span>
    <span className="dashboard-level-xp">{(summary.xp - summary.current).toLocaleString("es-MX")} / {(summary.next - summary.current).toLocaleString("es-MX")} XP</span>
    <span className="dashboard-level-progress" aria-hidden="true"><span style={{ width: `${Math.round(summary.progress * 100)}%` }} /></span>
  </div>;
}
