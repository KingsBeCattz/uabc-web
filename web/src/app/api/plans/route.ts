import { batch } from "@/lib/platform";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db, plansForUser } from "@/lib/db";
import { programs, coursesForCareer, catalogMeta } from "@/lib/scheduler";
import { careerName } from "@/lib/professors";

export const runtime = "nodejs";

export async function GET() {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  return NextResponse.json({ plans: await plansForUser(account.id) }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para guardar tu horario." }, { status: 401 });
  let body: { career?: unknown; bundleIds?: unknown; option?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Datos inválidos." }, { status: 400 }); }
  const career = typeof body.career === "string" ? body.career : "";
  const bundleIds = Array.isArray(body.bundleIds) ? body.bundleIds : [];
  if (!programs.includes(career) || bundleIds.length < 1 || bundleIds.length > 7 || bundleIds.some((id) => typeof id !== "string") || new Set(bundleIds).size !== bundleIds.length) {
    return NextResponse.json({ error: "Horario inválido." }, { status: 400 });
  }
  const available = new Map(coursesForCareer(career).flatMap((course) => course.bundles.map((bundle) => [bundle.id, bundle] as const)));
  const bundles = bundleIds.map((id) => available.get(id));
  if (bundles.some((bundle) => !bundle) || new Set(bundles.map((bundle) => bundle?.clave)).size !== bundles.length) {
    return NextResponse.json({ error: "Hay grupos fuera de la oferta." }, { status: 400 });
  }
  const id = randomUUID();
  const option = Number.isInteger(body.option) && Number(body.option) > 0 ? Number(body.option) : 1;
  const name = `${careerName(career)} · Opción ${option}`;
  await batch([
    ["INSERT INTO saved_plans (id, user_id, name, career, period, data) VALUES (?, ?, ?, ?, ?, ?)",
      id, account.id, name, career, catalogMeta.period, JSON.stringify(bundles)],
    ["INSERT INTO feed_posts (id, user_id, body, schedule_id) VALUES (?, ?, ?, ?)",
      `schedule-${id}`, account.id, `Guard? un horario de ${careerName(career)}`, id],
  ]);
  return NextResponse.json({ id, name }, { status: 201 });
}
