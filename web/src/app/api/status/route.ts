import { db } from "@/lib/db";
import { checkMediaStore } from "@/lib/platform";

export async function GET() {
  const [database, media, cimaInteractions, samples, shard] = await Promise.allSettled([
    Promise.resolve().then(() => db().prepare("SELECT 1 AS ok").get()),
    checkMediaStore(),
    fetch("https://cima-interactions.cima-uabc.workers.dev/health", { signal: AbortSignal.timeout(3500), cache: "no-store" }).then((response) => {
      if (!response.ok) throw new Error("Cima interactions unavailable");
    }),
    Promise.resolve().then(() => db().prepare(`SELECT component, COUNT(*) AS total, SUM(ok) AS successful,
      MAX(checked_at) AS last_checked, (SELECT ok FROM service_checks AS latest WHERE latest.component = service_checks.component ORDER BY checked_at DESC, id DESC LIMIT 1) AS latest_ok
      FROM service_checks WHERE datetime(checked_at) >= datetime('now', '-30 days') GROUP BY component`).all()),
    Promise.resolve().then(() => db().prepare("SELECT last_seen, guild_count FROM cima_shard_heartbeat WHERE shard_id = 0").get()),
  ]);
  return Response.json({
    web: "ok",
    database: database.status === "fulfilled" ? "ok" : "error",
    media: media.status === "fulfilled" ? "ok" : "error",
    cimaInteractions: cimaInteractions.status === "fulfilled" ? "ok" : "error",
    samples: samples.status === "fulfilled" ? samples.value : [],
    shard: shard.status === "fulfilled" ? shard.value ?? null : null,
    checkedAt: new Date().toISOString(),
  }, { headers: { "Cache-Control": "no-store" } });
}
