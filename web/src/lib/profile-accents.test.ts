import { describe, expect, it } from "vitest";
import { darkProfileAccent, normalizeProfileAccent, profileAccentPalette } from "@/lib/profile-accents";

describe("darkProfileAccent", () => {
  it("maps curated accents to lighter dark variants", () => {
    for (const entry of profileAccentPalette) {
      expect(darkProfileAccent(entry.hex)).toBe(entry.dark);
      expect(darkProfileAccent(entry.hex.toUpperCase())).toBe(entry.dark);
    }
  });

  it("falls back to default green and lifts custom colors", () => {
    expect(darkProfileAccent(null)).toBe(darkProfileAccent(normalizeProfileAccent(null)));
    expect(darkProfileAccent("#112233")).not.toBe("#112233");
    expect(darkProfileAccent("#112233").startsWith("#")).toBe(true);
  });
});
