import { describe, expect, it } from "vitest";
import { cleanProfessorCourses } from "./professor-courses";

describe("cleanProfessorCourses", () => {
  it("removes fragments and institution names from imported subjects", () => {
    expect(cleanProfessorCourses([
      { name: "Programación", mentions: 12 },
      { name: "Programación avanzada", mentions: 3 },
      { name: "Ia", mentions: 2 },
      { name: "P-avanzada", mentions: 1 },
      { name: "Progranacion", mentions: 1 },
      { name: "Facultad de medicina", mentions: 1 },
    ])).toEqual(["Programación", "Programación Avanzada"]);
  });

  it("deduplicates spelling and accents while retaining distinct courses", () => {
    expect(cleanProfessorCourses([
      { name: "Química", mentions: 5 },
      { name: "QUIMICA", mentions: 2 },
      { name: "Química general", mentions: 4 },
      { name: "Anatomía", mentions: 3 },
      { name: "Anatomía topográfica", mentions: 2 },
    ])).toEqual(["Química", "Química General", "Anatomía", "Anatomía topográfica"]);
  });

  it("splits slash-joined multi-subject strings into unique display names", () => {
    const cleaned = cleanProfessorCourses([
      { name: "Cálculo Multivariable / Ecuaciones Diferenciales", mentions: 4 },
      { name: "Ecuaciones Diferenciales", mentions: 1 },
    ]);
    expect(cleaned).toContain("Ecuaciones Diferenciales");
    expect(cleaned.some((name) => /multivariable/i.test(name))).toBe(true);
    expect(cleaned.some((name) => name.includes("/"))).toBe(false);
  });
});
