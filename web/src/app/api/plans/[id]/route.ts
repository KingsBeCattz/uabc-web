import { currentAccount } from "@/lib/auth";
import { batch } from "@/lib/platform";
import { db, type SavedPlanRow } from "@/lib/db";
import { programs, catalogMeta, coursesForCareer, type Bundle } from "@/lib/scheduler";
import { careerName } from "@/lib/career-names";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const account = await currentAccount();
  if (!account) return new Response("Inicia sesión.", { status: 401 });
  const { id } = await context.params;
  const plan = await db().prepare("SELECT id, name, career, period, data, created_at, EXISTS(SELECT 1 FROM feed_posts WHERE schedule_id = saved_plans.id AND user_id = ?) AS shared FROM saved_plans WHERE id = ? AND user_id = ?").get(account.id, id, account.id) as (SavedPlanRow & { shared: number }) | undefined;
  if (!plan) return new Response("Horario no encontrado.", { status: 404 });
  if (new URL(request.url).searchParams.get("format") === "json") return Response.json({ plan }, { headers: { "Cache-Control": "private, no-store" } });
  const bundles = JSON.parse(plan.data) as Bundle[];
  const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const rows = [["Materia", "Clave", "Grupo", "Profesor", "Día", "Inicio", "Fin"],
    ...bundles.flatMap((bundle) => bundle.sessions.map((session) => [
      bundle.materia, bundle.clave, bundle.grupoPagina,
      [...new Set(bundle.components.map((item) => item.docente).filter(Boolean))].join(" / "),
      session.dia, session.inicio, session.fin,
    ]))];
  const csv = `\uFEFF${rows.map((row) => row.map(quote).join(",")).join("\r\n")}`;
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="horario-uabc-${plan.period}.csv"`, "Cache-Control": "private, no-store" },
  });
}

export async function PATCH(request: Request, context: Context) {
  const account = await currentAccount();
  if (!account) return Response.json({ error: "Inicia sesión." }, { status: 401 });
  const { id } = await context.params;
  const input = await request.json().catch(() => null) as { name?: unknown } | null;
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  if (name.length < 3 || name.length > 80) return Response.json({ error: "El nombre debe tener entre 3 y 80 caracteres." }, { status: 400 });
  const result = await db().prepare("UPDATE saved_plans SET name = ? WHERE id = ? AND user_id = ?").run(name, id, account.id);
  if (!result.changes) return Response.json({ error: "Horario no encontrado." }, { status: 404 });
  return Response.json({ name });
}

export async function DELETE(_request: Request, context: Context) {
  const account = await currentAccount();
  if (!account) return Response.json({ error: "Inicia sesión." }, { status: 401 });
  const { id } = await context.params;
  const result = await db().prepare("DELETE FROM saved_plans WHERE id = ? AND user_id = ?").run(id, account.id);
  if (!result.changes) return Response.json({ error: "Horario no encontrado." }, { status: 404 });
  await db().prepare("DELETE FROM feed_posts WHERE schedule_id = ? AND user_id = ?").run(id, account.id);
  return Response.json({ ok: true });
}

export async function PUT(request: Request, context: Context) {
  const account = await currentAccount();
  if (!account) return Response.json({ error: "Inicia sesión." }, { status: 401 });
  const { id } = await context.params;
  const current = await db().prepare("SELECT id FROM saved_plans WHERE id = ? AND user_id = ?").get(id, account.id);
  if (!current) return Response.json({ error: "Horario no encontrado." }, { status: 404 });
  const input = await request.json().catch(() => null) as { career?: unknown; bundleIds?: unknown; shareToFeed?: unknown } | null;
  const career = typeof input?.career === "string" ? input.career : "";
  const bundleIds = Array.isArray(input?.bundleIds) ? input.bundleIds : [];
  if (input?.shareToFeed !== undefined && typeof input.shareToFeed !== "boolean") return Response.json({ error: "Opción de publicación inválida." }, { status: 400 });
  if (!programs.includes(career) || bundleIds.length < 1 || bundleIds.length > 7 || bundleIds.some((key) => typeof key !== "string") || new Set(bundleIds).size !== bundleIds.length) return Response.json({ error: "Horario inválido." }, { status: 400 });
  const available = new Map(coursesForCareer(career).flatMap((course) => course.bundles.map((bundle) => [bundle.id, bundle] as const)));
  const bundles = bundleIds.map((key) => available.get(key));
  if (bundles.some((bundle) => !bundle) || new Set(bundles.map((bundle) => bundle?.clave)).size !== bundles.length) return Response.json({ error: "Hay grupos fuera de la oferta." }, { status: 400 });
  const rows: [string, ...unknown[]][] = [["UPDATE saved_plans SET career = ?, period = ?, data = ? WHERE id = ? AND user_id = ?",
    career, catalogMeta.period, JSON.stringify(bundles), id, account.id]];
  if (input?.shareToFeed === true) {
    rows.push(["INSERT OR IGNORE INTO feed_posts (id, user_id, body, schedule_id) VALUES (?, ?, ?, ?)",
      `schedule-${id}`, account.id, `Guardó un horario de ${careerName(career)}`, id]);
    rows.push(["UPDATE feed_posts SET body = ? WHERE schedule_id = ? AND user_id = ?",
      `Guardó un horario de ${careerName(career)}`, id, account.id]);
  } else if (input?.shareToFeed === false) {
    rows.push(["DELETE FROM feed_posts WHERE schedule_id = ? AND user_id = ?", id, account.id]);
  } else {
    rows.push(["UPDATE feed_posts SET body = ? WHERE schedule_id = ? AND user_id = ?",
      `Guardó un horario de ${careerName(career)}`, id, account.id]);
  }
  await batch(rows);
  return Response.json({ id });
}
