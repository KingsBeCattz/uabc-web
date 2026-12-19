import { describe, expect, it } from "vitest";
import { levelFromXp, levelTone, summarizeXp, xpForLevel, XP } from "./levels";

describe("shared levels", () => {
  it("matches Cima's thresholds at each rank boundary", () => {
    for (const level of [0, 1, 2, 5, 8, 14, 20, 26, 32, 55]) {
      expect(levelFromXp(xpForLevel(level))).toBe(level);
      if (level > 0) expect(levelFromXp(xpForLevel(level) - 1)).toBe(level - 1);
    }
    expect([0, 2, 5, 8, 14, 20, 26, 32].map(levelTone)).toEqual([
      "starter", "teal", "violet", "pink", "holo", "crimson", "gold", "legend",
    ]);
  });

  it("uses twice the bot's base XP and triples the highest app award for a review", () => {
    expect(XP.post).toBe(40);
    expect(XP.comment).toBe(40);
    expect(XP.schedule).toBe(40);
    expect(XP.review).toBe(120);
    const summary = summarizeXp(120);
    expect(summary.level).toBe(1);
    expect(summary.progress).toBeCloseTo(0.1);
  });
});
