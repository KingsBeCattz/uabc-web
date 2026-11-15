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
    ])).toEqual(["Programación", "Programación avanzada"]);
  });

  it("deduplicates spelling and accents while retaining distinct courses", () => {
    expect(cleanProfessorCourses([
      { name: "Química", mentions: 5 },
      { name: "QUIMICA", mentions: 2 },
      { name: "Química general", mentions: 4 },
      { name: "Anatomía", mentions: 3 },
      { name: "Anatomía topográfica", mentions: 2 },
    ])).toEqual(["Química", "Química general", "Anatomía", "Anatomía topográfica"]);
  });
});
