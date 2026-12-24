import { describe, expect, it } from "vitest";
import { buildRankingSearchIndex, highlightQuery, matchesRankingSearchQuery, rankRankingSearchHits, rankRankingSearchHitsFromIndex, type RankingSearchRecord } from "./ranking-search";
import { matchesTeacherQuery } from "./teacher-names";

function record(partial: Partial<RankingSearchRecord> & Pick<RankingSearchRecord, "key" | "name">): RankingSearchRecord {
  return {
    courses: [],
    campuses: ["Tijuana"],
    faculties: ["Facultad de Ciencias Químicas e Ingeniería"],
    rating: null,
    count: 0,
    ...partial,
  };
}

describe("ranking search typeahead", () => {
  it("ranks an exact first name ahead of a longer prefix and a later token", () => {
    const hits = rankRankingSearchHits([
      record({ key: "later", name: "Arroyo Cossio Arturo Julian", campuses: ["Ensenada"] }),
      record({ key: "prefix", name: "Juliana Lopez", campuses: ["Mexicali"] }),
      record({ key: "exact", name: "Julian Aguilar Duque" }),
    ], "julian");
    expect(hits.map((hit) => hit.name)).toEqual([
      "Julian Aguilar Duque",
      "Juliana Lopez",
      "Arroyo Cossio Arturo Julian",
    ]);
  });

  it("matches last-first catalog names and course tokens instantly", () => {
    expect(matchesRankingSearchQuery("GARCIA LOPEZ EDGAR JOSUE", ["Intervención comunicativa en el espacio público"], "edgar garcia")).toBe(true);
    expect(matchesRankingSearchQuery("Bedolla Huerta Brenda Beatriz", ["Radio digital y podcast"], "bedolla radio")).toBe(true);
    const hits = rankRankingSearchHits([
      record({ key: "bedolla", name: "Bedolla Huerta Brenda Beatriz", courses: ["Radio digital y podcast"], campuses: ["Tijuana"] }),
      record({ key: "radio-other", name: "Ana Perez", courses: ["Cálculo"] }),
    ], "radio");
    expect(hits[0]?.name).toBe("Bedolla Huerta Brenda Beatriz");
    expect(hits[0]?.matchedCourse).toBe("Radio digital y podcast");
  });

  it("treats a first letter as a prefix, not a substring anywhere in the name", () => {
    expect(matchesRankingSearchQuery("Julian Aguilar Duque", [], "j")).toBe(true);
    expect(matchesRankingSearchQuery("Ana Perez", ["Cálculo"], "j")).toBe(false);
    expect(matchesRankingSearchQuery("Ana Perez", ["Juicios Orales"], "j")).toBe(false);
    expect(rankRankingSearchHits([
      record({ key: "ana", name: "Ana Perez" }),
      record({ key: "julian", name: "Julian Aguilar Duque" }),
    ], "j").map((hit) => hit.name)).toEqual(["Julian Aguilar Duque"]);
  });

  it("highlights the typed prefix without a yellow mark", () => {
    expect(highlightQuery("Julian Aguilar Duque", "jul")).toEqual([
      { text: "Jul", match: true },
      { text: "ian Aguilar Duque", match: false },
    ]);
    expect(highlightQuery("José Luis", "jose")).toEqual([
      { text: "José", match: true },
      { text: " Luis", match: false },
    ]);
    expect(rankRankingSearchHits([], "julian")).toEqual([]);
  });

  it("uses the first-token index and still filters with matchesTeacherQuery", () => {
    const records = [
      record({ key: "edgar", name: "Edgar Josue Garcia Lopez", catalogKey: "GARCIA LOPEZ EDGAR JOSUE", courses: ["Intervención comunicativa en el espacio público"] }),
      record({ key: "ana", name: "Ana Perez", courses: ["Juicios Orales"] }),
      record({ key: "julian", name: "Julian Aguilar Duque" }),
    ];
    const index = buildRankingSearchIndex(records);
    expect(rankRankingSearchHitsFromIndex(index, "j").map((hit) => hit.name)).toEqual(["Julian Aguilar Duque"]);
    expect(matchesTeacherQuery(records[0].catalogKey ?? "", records[0].courses, "edgar garcia")).toBe(true);
    expect(rankRankingSearchHitsFromIndex(index, "edgar garcia")[0]?.name).toBe("Edgar Josue Garcia Lopez");
    expect(rankRankingSearchHitsFromIndex(index, "radio")).toEqual([]);
    expect(rankRankingSearchHitsFromIndex(index, "alviua")).toEqual([]);
  });
});
