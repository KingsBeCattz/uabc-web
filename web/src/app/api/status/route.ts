import { db } from "@/lib/db";

export async function GET() {
  try {
    await db().prepare("SELECT 1 AS ok").get();
    return Response.json({ web: "ok", database: "ok", checkedAt: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ web: "ok", database: "error", checkedAt: new Date().toISOString() }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
