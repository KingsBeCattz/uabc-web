import { describe, expect, it } from "vitest";
import { campusCoverage } from "./campus-coverage";
import { campuses, faculties } from "./faculty-catalog";
import { coursesForCareer } from "./scheduler";

describe("campus coverage snapshot", () => {
  it("matches the share of careers that already have a 2027-1 schedule", () => {
    const live = campuses.map((name) => {
      const items = faculties.filter((unit) => unit.campus === name).flatMap((unit) => unit.items);
      const available = items.filter((item) => item.key && coursesForCareer(item.key).length).length;
      const percent = items.length ? Math.round((100 * available) / items.length) : 0;
      return { name, percent };
    });
    expect(campusCoverage).toEqual(live);
  });
});
