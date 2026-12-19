import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { batch, discordSecrets } from "@/lib/platform";
import { summarizeXp } from "@/lib/levels";

export const runtime = "nodejs";
const GUILD_ID = "1512970933399195658";
type Profile = { discordId: string; xp: number; lastAwardedAt: number; countingNumbers: number };

function authorized(request: Request) {
  const expected = discordSecrets().levelsSecret;
  const received = request.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "";
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return Boolean(expected) && a.length === b.length && timingSafeEqual(a, b);
}

function validProfile(value: unknown): value is Profile {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return typeof p.discordId === "string" && /^\d{17,20}$/.test(p.discordId)
    && [p.xp, p.lastAwardedAt, p.countingNumbers].every((n) => Number.isSafeInteger(n) && Number(n) >= 0)
    && Number(p.xp) <= 1_000_000_000 && Number(p.countingNumbers) <= 1_000_000;
}

export async function GET(request: Request) {
  if (!authorized(request)) return new Response(null, { status: 401 });
  const params = new URL(request.url).searchParams;
  if (params.get("all") === "1") {
    const rows = await db().prepare(`SELECT ids.discord_id, COALESCE(discord_levels.xp, 0) AS xp,
      COALESCE(discord_levels.last_awarded_at, 0) AS last_awarded_at,
      COALESCE(discord_levels.counting_numbers, 0) AS counting_numbers,
      COALESCE((SELECT SUM(xp) FROM xp_awards WHERE user_id = discord_links.user_id), 0) AS app_xp
      FROM (SELECT discord_id FROM discord_levels WHERE guild_id = ? UNION SELECT discord_id FROM discord_links) AS ids
      LEFT JOIN discord_levels ON discord_levels.discord_id = ids.discord_id
      LEFT JOIN discord_links ON discord_links.discord_id = ids.discord_id`).all(GUILD_ID) as { discord_id: string; xp: number; last_awarded_at: number; counting_numbers: number; app_xp: number }[];
    return NextResponse.json({ profiles: Object.fromEntries(rows.map((row) => [row.discord_id, {
      xp: row.xp, appXp: row.app_xp, totalXp: row.xp + row.app_xp, level: summarizeXp(row.xp + row.app_xp).level,
      lastAwardedAt: row.last_awarded_at, countingNumbers: row.counting_numbers,
    }])) }, { headers: { "Cache-Control": "no-store" } });
  }
  const discordId = params.get("discordId") ?? "";
  if (!/^\d{17,20}$/.test(discordId)) return new Response(null, { status: 400 });
  const row = await db().prepare(`SELECT COALESCE(discord_levels.xp, 0) AS xp,
    COALESCE(discord_levels.last_awarded_at, 0) AS last_awarded_at,
    COALESCE(discord_levels.counting_numbers, 0) AS counting_numbers,
    COALESCE((SELECT SUM(xp) FROM xp_awards WHERE user_id = discord_links.user_id), 0) AS app_xp
    FROM (SELECT ? AS discord_id) AS ids
    LEFT JOIN discord_levels ON discord_levels.discord_id = ids.discord_id
    LEFT JOIN discord_links ON discord_links.discord_id = ids.discord_id
    WHERE discord_levels.discord_id IS NOT NULL OR discord_links.discord_id IS NOT NULL`).get(discordId) as { xp: number; last_awarded_at: number; counting_numbers: number; app_xp: number } | undefined;
  if (!row) return NextResponse.json({ found: false, xp: 0, appXp: 0, totalXp: 0, level: 0 });
  const summary = summarizeXp(row.xp + row.app_xp);
  return NextResponse.json({ found: true, xp: row.xp, appXp: row.app_xp, totalXp: summary.xp, level: summary.level,
    lastAwardedAt: row.last_awarded_at, countingNumbers: row.counting_numbers }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!authorized(request)) return new Response(null, { status: 401 });
  const raw = await request.text();
  if (raw.length > 100_000) return new Response(null, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return new Response(null, { status: 400 }); }
  const profiles = (body as { profiles?: unknown })?.profiles;
  if (!Array.isArray(profiles) || profiles.length < 1 || profiles.length > 500 || !profiles.every(validProfile))
    return new Response(null, { status: 400 });
  const sql = `INSERT INTO discord_levels (discord_id, guild_id, xp, last_awarded_at, counting_numbers)
    VALUES (?, ?, ?, ?, ?) ON CONFLICT(discord_id) DO UPDATE SET
    xp = MAX(discord_levels.xp, excluded.xp),
    last_awarded_at = MAX(discord_levels.last_awarded_at, excluded.last_awarded_at),
    counting_numbers = MAX(discord_levels.counting_numbers, excluded.counting_numbers)`;
  for (let offset = 0; offset < profiles.length; offset += 50) {
    await batch(profiles.slice(offset, offset + 50).map((profile) => [sql, profile.discordId, GUILD_ID, profile.xp, profile.lastAwardedAt, profile.countingNumbers]));
  }
  return NextResponse.json({ synced: profiles.length }, { headers: { "Cache-Control": "no-store" } });
}
