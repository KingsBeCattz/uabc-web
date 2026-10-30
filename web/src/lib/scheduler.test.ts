import { describe, expect, it } from "vitest";
import { careers, coursesForCareer, overlaps, weekdays } from "./scheduler";

describe("catálogo 2024-2", () => {
  it("incluye tronco común y cinco carreras del PDF", () => {
    expect(careers).toHaveLength(5);
    const catalog = coursesForCareer("INGENIERO EN COMPUTACION");
    expect(catalog.length).toBeGreaterThan(20);
    expect(catalog.some((course) => course.bundles.some((option) => option.carrera.includes("TRONCO COMUN")))).toBe(true);
    expect(catalog.every((course) => course.bundles.every((option) => option.sessions.length > 0))).toBe(true);
    for (const career of careers) {
      for (const course of coursesForCareer(career)) {
        for (const option of course.bundles) {
          expect(option.sessions.every((session) => weekdays.includes(session.dia))).toBe(true);
        }
      }
    }
  });

  it("acepta clases consecutivas y detecta traslapes", () => {
    const first = { dia: "lunes" as const, inicio: "08:00", fin: "09:00" };
    expect(overlaps(first, { dia: "lunes", inicio: "09:00", fin: "10:00" })).toBe(false);
    expect(overlaps(first, { dia: "lunes", inicio: "08:59", fin: "10:00" })).toBe(true);
  });
});
