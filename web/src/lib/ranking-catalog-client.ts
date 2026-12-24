import type { RankingCatalogPayload } from "./ranking-catalog-types";

let pending: Promise<RankingCatalogPayload> | null = null;

export function prefetchRankingCatalog() {
  pending ??= fetch("/api/ranking/catalog")
    .then((response) => {
      if (!response.ok) throw new Error("No se pudo cargar el ranking.");
      return response.json() as Promise<RankingCatalogPayload>;
    })
    .catch((error) => {
      pending = null;
      throw error;
    });
  return pending;
}
