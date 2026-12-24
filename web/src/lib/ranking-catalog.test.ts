import { describe, expect, it } from "vitest";
import { landingRankingPreview } from "./landing-ranking-preview";
import { knownRankingProfessorKey, rankingCatalog, rankingCatalogJson } from "./ranking-catalog";
import { publicProfessorIndex } from "./public-professors";
import { rankingProfessors } from "./professors";

describe("ranking catalog", () => {
  it("keeps every professor and pre-cleans public courses", () => {
    const catalog = rankingCatalog();
    expect(catalog.professors).toHaveLength(rankingProfessors.length);
    expect(catalog.publicProfessors).toHaveLength(publicProfessorIndex.length);
    expect(catalog.subjects.length).toBeGreaterThan(100);
    expect(catalog.publicProfessors.every((entry) => entry.key.startsWith("misprofesores:"))).toBe(true);
    expect(catalog.publicProfessors.some((entry) => entry.courses.length > 0)).toBe(true);
    expect(knownRankingProfessorKey(catalog.professors[0]!.key)).toBe(true);
    expect(knownRankingProfessorKey(`misprofesores:${catalog.publicProfessors[0]!.id}`)).toBe(true);
    expect(knownRankingProfessorKey("missing-professor")).toBe(false);
  });

  it("serializes the catalog once for the cached payload", () => {
    expect(rankingCatalogJson()).toBe(rankingCatalogJson());
    expect(rankingCatalogJson().length).toBeGreaterThan(100_000);
  });
});

describe("landing ranking preview", () => {
  it("sends seven rated teachers per campus instead of the full index", () => {
    const preview = landingRankingPreview();
    expect(preview.Tijuana).toHaveLength(7);
    expect(preview.Mexicali).toHaveLength(7);
    expect(preview.Ensenada).toHaveLength(7);
    expect(JSON.stringify(preview).length).toBeLessThan(8_000);
    expect(preview.Mexicali[0]!.rating_count).toBeGreaterThan(0);
  });
});
