import { db } from "@/lib/db";
import { checkMediaStore } from "@/lib/platform";

export async function GET() {
  const [database, media, samples, history, shard] = await Promise.allSettled([
    Promise.resolve().then(() => db().prepare("SELECT 1 AS ok").get()),
    checkMediaStore(),
    Promise.resolve().then(() => db().prepare(`SELECT component, COUNT(*) AS total, SUM(ok) AS successful,
      MAX(checked_at) AS last_checked, (SELECT ok FROM service_checks AS latest WHERE latest.component = service_checks.component ORDER BY checked_at DESC, id DESC LIMIT 1) AS latest_ok
      FROM service_checks WHERE datetime(checked_at) >= datetime('now', '-30 days') GROUP BY component`).all()),
    Promise.resolve().then(() => db().prepare(`SELECT component, CAST(CAST(strftime('%s', checked_at) AS INTEGER) / 43200 AS INTEGER) AS slot,
      SUM(ok) AS successful, COUNT(*) AS total FROM service_checks
      WHERE datetime(checked_at) >= datetime('now', '-30 days') AND component != 'cimaInteractions'
      GROUP BY component, slot ORDER BY slot DESC`).all()),
    Promise.resolve().then(() => db().prepare("SELECT last_seen, guild_count FROM cima_shard_heartbeat WHERE shard_id = 0").get()),
  ]);
  return Response.json({
    web: "ok",
    database: database.status === "fulfilled" ? "ok" : "error",
    media: media.status === "fulfilled" ? "ok" : "error",
    samples: samples.status === "fulfilled" ? samples.value : [],
    history: history.status === "fulfilled" ? history.value : [],
    shard: shard.status === "fulfilled" ? shard.value ?? null : null,
    checkedAt: new Date().toISOString(),
  }, { headers: { "Cache-Control": "no-store" } });
}
