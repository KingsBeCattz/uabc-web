import { NextResponse } from "next/server";
import { adminHostGate, currentAdminSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

type CountRow = { count: number };
type DayRow = { day: string; count: number };
type NamedRow = { name: string; count: number };
type UserRow = {
  id: string;
  name: string;
  handle: string | null;
  email: string;
  campus: string | null;
  faculty: string | null;
  role: string | null;
  created_at: string;
  last_active_at: string | null;
};

function fillDays(rows: DayRow[], days = 14) {
  const byDay = new Map(rows.map((row) => [row.day, Number(row.count)]));
  const series: DayRow[] = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() - offset);
    const day = date.toISOString().slice(0, 10);
    series.push({ day, count: byDay.get(day) ?? 0 });
  }
  return series;
}

export async function GET() {
  const blocked = await adminHostGate();
  if (blocked) return blocked;
  if (!await currentAdminSession()) {
    return NextResponse.json({ error: "Entra con tu código de autenticador." }, { status: 401 });
  }
  const database = db();
  const users = await database.prepare("SELECT COUNT(*) AS count FROM users").get() as CountRow;
  const sessions = await database.prepare("SELECT COUNT(*) AS count FROM sessions WHERE expires_at > ?").get(Date.now()) as CountRow;
  const online = await database.prepare("SELECT COUNT(*) AS count FROM users WHERE last_active_at IS NOT NULL AND last_active_at > datetime('now', '-5 minutes')").get() as CountRow;
  const places = await database.prepare("SELECT COUNT(*) AS count FROM admin_restaurants").get() as CountRow;
  const signups = await database.prepare(`SELECT date(created_at) AS day, COUNT(*) AS count FROM users
    WHERE date(created_at) >= date('now', '-13 days') GROUP BY date(created_at) ORDER BY day`).all() as DayRow[];
  const activity = await database.prepare(`SELECT date(last_active_at) AS day, COUNT(*) AS count FROM users
    WHERE last_active_at IS NOT NULL AND date(last_active_at) >= date('now', '-13 days')
    GROUP BY date(last_active_at) ORDER BY day`).all() as DayRow[];
  const campuses = await database.prepare(`SELECT COALESCE(NULLIF(trim(campus), ''), 'Sin campus') AS name, COUNT(*) AS count
    FROM users GROUP BY COALESCE(NULLIF(trim(campus), ''), 'Sin campus') ORDER BY count DESC LIMIT 8`).all() as NamedRow[];
  const roles = await database.prepare(`SELECT COALESCE(NULLIF(trim(role), ''), 'estudiante') AS name, COUNT(*) AS count
    FROM users GROUP BY COALESCE(NULLIF(trim(role), ''), 'estudiante') ORDER BY count DESC`).all() as NamedRow[];
  const faculties = await database.prepare(`SELECT COALESCE(NULLIF(trim(faculty), ''), 'Sin facultad') AS name, COUNT(*) AS count
    FROM users GROUP BY COALESCE(NULLIF(trim(faculty), ''), 'Sin facultad') ORDER BY count DESC LIMIT 6`).all() as NamedRow[];
  const recent = await database.prepare(`SELECT id,
    COALESCE(NULLIF(trim(COALESCE(first_name,'') || ' ' || COALESCE(last_name,'')), ''), name) AS name,
    username AS handle, email, campus, faculty, role, created_at, last_active_at
    FROM users ORDER BY COALESCE(last_active_at, created_at) DESC LIMIT 40`).all() as UserRow[];
  return NextResponse.json({
    totals: {
      users: Number(users?.count ?? 0),
      sessions: Number(sessions?.count ?? 0),
      online: Number(online?.count ?? 0),
      places: Number(places?.count ?? 0),
    },
    signups: fillDays(signups.map((row) => ({ day: row.day, count: Number(row.count) }))),
    activity: fillDays(activity.map((row) => ({ day: row.day, count: Number(row.count) }))),
    campuses: campuses.map((row) => ({ name: row.name, count: Number(row.count) })),
    roles: roles.map((row) => ({ name: row.name, count: Number(row.count) })),
    faculties: faculties.map((row) => ({ name: row.name, count: Number(row.count) })),
    recent,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
