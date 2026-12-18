interface Env {
  DB: D1Database;
  OPTIMIZER: Fetcher;
  STATUS_SECRET?: string;
}

const STATUS_URL = "https://uabc.app/api/status";
const IMAGE_URL = "https://uabc.app/_next/image?url=%2Fuabc-app-logo-white.png&w=384&q=75";

function authorized(request: Request, secret?: string): boolean {
  const candidate = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!candidate || !secret || candidate.length !== secret.length) return false;
  let difference = 0;
  for (let index = 0; index < secret.length; index += 1) difference |= candidate.charCodeAt(index) ^ secret.charCodeAt(index);
  return difference === 0;
}

async function probe(action: () => Promise<boolean>): Promise<boolean> {
  try { return await action(); } catch { return false; }
}

async function checkServices(env: Env) {
  const result: Record<string, boolean> = { database: false, media: false };
  result.web = await probe(async () => {
    const response = await fetch(STATUS_URL, { cache: "no-store", signal: AbortSignal.timeout(7000) });
    if (!response.ok) return false;
    const status = await response.json() as { web?: string; database?: string; media?: string };
    result.database = status.database === "ok";
    result.media = status.media === "ok";
    return status.web === "ok";
  });
  result.images = await probe(async () => {
    const response = await fetch(IMAGE_URL, { cache: "no-store", signal: AbortSignal.timeout(7000) });
    return response.ok && (response.headers.get("content-type") ?? "").startsWith("image/");
  });
  result.optimizer = await probe(async () => {
    const response = await env.OPTIMIZER.fetch("https://optimizer/solve", {
      method: "POST",
      body: JSON.stringify({
        courses: [{ clave: "status-probe", materia: "Comprobación", bundles: [{
          id: "status-probe-1", clave: "status-probe", controls: [], teachers: [],
          sessions: [{ dia: "lunes", inicio: "09:00", fin: "10:00" }],
        }] }],
        preferences: { start: "07:00", end: "22:00", blockedDay: "ninguno", requireFreeBlock: false, freeStart: "13:00", freeEnd: "14:00" },
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return false;
    const data = await response.json() as { engine?: string; plans?: { bundleIds?: string[] }[] };
    return data.engine === "Google OR-Tools CP-SAT" && data.plans?.[0]?.bundleIds?.includes("status-probe-1") === true;
  });
  result.discord = await probe(async () => {
    const heartbeat = await env.DB.prepare("SELECT last_seen FROM cima_shard_heartbeat WHERE shard_id = 0").first<{ last_seen: string }>();
    return Boolean(heartbeat && Date.now() - new Date(heartbeat.last_seen).getTime() < 150_000);
  });
  const checkedAt = new Date().toISOString();
  await env.DB.batch(Object.entries(result).map(([component, ok]) =>
    env.DB.prepare("INSERT INTO service_checks (component, checked_at, ok) VALUES (?, ?, ?)")
      .bind(component, checkedAt, ok ? 1 : 0)));
  return result;
}

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (request.method === "GET" && path === "/health") return json({ status: "ready" });
    if (request.method === "POST" && path === "/heartbeat") {
      if (!authorized(request, env.STATUS_SECRET)) return json({ error: "Unauthorized" }, 401);
      let body: { shardId?: number; guildCount?: number };
      try { body = await request.json() as typeof body; } catch { return json({ error: "Invalid JSON" }, 400); }
      if (!Number.isSafeInteger(body.shardId) || body.shardId! < 0 || body.shardId! > 1024 ||
          !Number.isSafeInteger(body.guildCount) || body.guildCount! < 0 || body.guildCount! > 100000) {
        return json({ error: "Invalid heartbeat" }, 400);
      }
      await env.DB.prepare("INSERT INTO cima_shard_heartbeat (shard_id, last_seen, guild_count) VALUES (?, ?, ?) ON CONFLICT(shard_id) DO UPDATE SET last_seen = excluded.last_seen, guild_count = excluded.guild_count")
        .bind(body.shardId, new Date().toISOString(), body.guildCount).run();
      return json({ ok: true });
    }
    if (request.method === "POST" && path === "/check") {
      if (!authorized(request, env.STATUS_SECRET)) return json({ error: "Unauthorized" }, 401);
      return json(await checkServices(env));
    }
    return json({ error: "Not found" }, 404);
  },
  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    await checkServices(env);
  },
};
