import { db } from "@/lib/db";
import { checkMediaStore } from "@/lib/platform";

export async function GET() {
  const [database, media, cimaInteractions] = await Promise.allSettled([
    Promise.resolve().then(() => db().prepare("SELECT 1 AS ok").get()),
    checkMediaStore(),
    fetch("https://cima-interactions.cima-uabc.workers.dev/health", { signal: AbortSignal.timeout(3500), cache: "no-store" }).then((response) => {
      if (!response.ok) throw new Error("Cima interactions unavailable");
    }),
  ]);
  return Response.json({
    web: "ok",
    database: database.status === "fulfilled" ? "ok" : "error",
    media: media.status === "fulfilled" ? "ok" : "error",
    cimaInteractions: cimaInteractions.status === "fulfilled" ? "ok" : "error",
    checkedAt: new Date().toISOString(),
  }, { headers: { "Cache-Control": "no-store" } });
}
