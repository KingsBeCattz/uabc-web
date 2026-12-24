import { rankingCatalogJson } from "@/lib/ranking-catalog";

export const runtime = "nodejs";

export async function GET() {
  return new Response(rankingCatalogJson(), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
