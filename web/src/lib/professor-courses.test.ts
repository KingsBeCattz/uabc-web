import { describe, expect, it } from "vitest";
import { cleanProfessorCourses, rankingCourseTitles } from "./professor-courses";

describe("cleanProfessorCourses", () => {
  it("keeps only catalog subjects and drops institution or junk labels", () => {
    expect(cleanProfessorCourses([
      { name: "Programación", mentions: 12 },
      { name: "Programación avanzada", mentions: 3 },
      { name: "Ia", mentions: 2 },
      { name: "P-avanzada", mentions: 1 },
      { name: "Progranacion", mentions: 1 },
      { name: "Facultad de medicina", mentions: 1 },
      { name: "Todas", mentions: 5 },
    ])).toEqual(["Programación", "Programación Avanzada"]);
  });

  it("deduplicates spelling and accents while retaining distinct catalog courses", () => {
    expect(cleanProfessorCourses([
      { name: "Química", mentions: 5 },
      { name: "QUIMICA", mentions: 2 },
      { name: "Química general", mentions: 4 },
      { name: "Anatomía", mentions: 3 },
      { name: "Anatomía topográfica", mentions: 2 },
    ])).toEqual(["Química", "Química General", "Anatomía", "Anatomía Topográfica"]);
  });

  it("keeps unmatched course titles instead of emptying the professor", () => {
    expect(cleanProfessorCourses([
      { name: "Anatomía", mentions: 4 },
      { name: "Sociologia", mentions: 2 },
      { name: "Facultad de medicina", mentions: 1 },
      { name: "Todas", mentions: 3 },
      { name: "Ia", mentions: 1 },
    ])).toEqual(["Anatomía", "Sociología"]);
  });

  it("splits slash-joined multi-subject strings into unique catalog names", () => {
    const cleaned = cleanProfessorCourses([
      { name: "Cálculo Multivariable / Ecuaciones Diferenciales", mentions: 4 },
      { name: "Ecuaciones Diferenciales", mentions: 1 },
    ]);
    expect(cleaned).toContain("Ecuaciones Diferenciales");
    expect(cleaned.some((name) => /multivariable/i.test(name))).toBe(true);
    expect(cleaned.some((name) => name.includes("/"))).toBe(false);
  });

  it("maps abbreviations and comma lists onto catalog titles", () => {
    const cleaned = cleanProfessorCourses([
      { name: "Esem", mentions: 4 },
      { name: "Esem, desarrollo humano", mentions: 2 },
      { name: "Coe", mentions: 3 },
      { name: "Introducción a la admi", mentions: 1 },
      { name: "Esem, etica, desarrollo humano y clases particulares", mentions: 1 },
    ]);
    expect(cleaned).toContain("Estructura Socioeconómica de México");
    expect(cleaned).toContain("Desarrollo Humano");
    expect(cleaned).toContain("Comunicación Oral y Escrita");
    expect(cleaned).toContain("Introducción a la Administración");
    expect(cleaned).toContain("Ética");
    expect(cleaned.every((name) => !/,/.test(name) && !/^(Esem|Coe|Conta)$/i.test(name))).toBe(true);
  });

  it("title-cases schedule labels and maps them onto catalog titles", () => {
    expect(rankingCourseTitles("COMUNICACION ORAL Y ESCRITA")).toEqual(["Comunicación Oral y Escrita"]);
    expect(rankingCourseTitles("Calculo diferencias")).toEqual(["Cálculo Diferencial"]);
    expect(rankingCourseTitles("Quimica / Quimica")).toEqual(["Química"]);
  });

  it("keeps Spanish particle titles and maps Hermenéuticas spelling", () => {
    expect(cleanProfessorCourses([{ name: "Taller de Teatro", mentions: 3 }])).toEqual(["Taller de Teatro"]);
    expect(cleanProfessorCourses([{ name: "Tallerdecomposicion", mentions: 2 }])).toEqual(["Taller de Composición"]);
    expect(rankingCourseTitles("Tallerdecomposicion")).toEqual(["Taller de Composición"]);
    expect(rankingCourseTitles("Criticas Hermenuticas")).toEqual(["Críticas Hermenéuticas"]);
    expect(rankingCourseTitles("Críticas Hermenéuticas")).toEqual(["Críticas Hermenéuticas"]);
  });
});
