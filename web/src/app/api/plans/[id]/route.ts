import { currentAccount } from "@/lib/auth";
import { db, type SavedPlanRow } from "@/lib/db";
import { type Bundle } from "@/lib/scheduler";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const account = await currentAccount();
  if (!account) return new Response("Inicia sesión.", { status: 401 });
  const { id } = await context.params;
  const plan = db().prepare("SELECT id, name, career, period, data, created_at FROM saved_plans WHERE id = ? AND user_id = ?").get(id, account.id) as SavedPlanRow | undefined;
  if (!plan) return new Response("Horario no encontrado.", { status: 404 });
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
