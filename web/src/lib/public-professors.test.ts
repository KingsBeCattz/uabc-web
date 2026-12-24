import { describe, expect, it } from "vitest";
import { canonicalPublicProfessorKey, publicProfessorIndex } from "./public-professors";
import rawIndex from "@/data/misprofesores-uabc-index.json";

describe("public professor index", () => {
  it("shows each normalized name once per campus and preserves a real source profile", () => {
    const seen = new Set<string>();
    for (const profile of publicProfessorIndex) {
      expect(rawIndex.some((entry) => entry.id === profile.id)).toBe(true);
      const key = `${profile.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase()}:${[...profile.campuses].sort().join("|")}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
    expect(publicProfessorIndex.length).toBeLessThan(rawIndex.length);
    expect(publicProfessorIndex.some((profile) => /el chivo/i.test(profile.name))).toBe(false);
  });

  it("keeps reviews from an older duplicate profile linked to the visible profile", () => {
    const duplicated = rawIndex.find((profile) => canonicalPublicProfessorKey(`misprofesores:${profile.id}`) !== `misprofesores:${profile.id}`)!;
    const canonicalKey = canonicalPublicProfessorKey(`misprofesores:${duplicated.id}`);
    expect(publicProfessorIndex.some((profile) => canonicalKey === `misprofesores:${profile.id}`)).toBe(true);
  });
});
