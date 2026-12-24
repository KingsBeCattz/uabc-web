import { describe, expect, it } from "vitest";
import { rankingProfessors } from "./professors";
import {
  cleanTeacherName,
  createTeacherQueryIndex,
  indexTeacherQueryEntry,
  matchesTeacherQuery,
  preferGivenNameFirst,
  sameTeacher,
  teacherCluster,
  teacherQueryCandidateIds,
} from "./teacher-names";

describe("cleanTeacherName", () => {
  it("strips employee numbers, leftover titles and school labels", () => {
    expect(cleanTeacherName("11114 VALENZUELA ROBLES MIGUEL ESTEBAN")).toBe("VALENZUELA ROBLES MIGUEL ESTEBAN");
    expect(cleanTeacherName("a la Actualidad 32921 GAMBOA HERNANDEZ JOCELYN")).toBe("GAMBOA HERNANDEZ JOCELYN");
    expect(cleanTeacherName("Uabc Fac. Enfermeria Tapia")).toBe("Tapia");
    expect(cleanTeacherName("tapia uabc fac. enfermeria")).toBe("tapia");
    expect(cleanTeacherName("DRA. CLAUDIA SOLEDAD HERRERA OLIVA")).toBe("CLAUDIA SOLEDAD HERRERA OLIVA");
    expect(cleanTeacherName("M.I. Julian Israel Aguilar Duque")).toBe("Julian Israel Aguilar Duque");
    expect(cleanTeacherName("Mtro. Juan Pérez")).toBe("Juan Pérez");
    expect(cleanTeacherName("Ocean. María López")).toBe("María López");
    expect(cleanTeacherName("Ing. Ana . Torres")).toBe("Ana Torres");
    expect(cleanTeacherName("Vacante")).toBe("");
    expect(cleanTeacherName("POR ASIGNAR")).toBe("");
  });

  it("keeps the same person after stripping a control number or title", () => {
    expect(teacherCluster("11114 VALENZUELA ROBLES MIGUEL ESTEBAN")).toBe(
      teacherCluster("VALENZUELA ROBLES MIGUEL ESTEBAN"),
    );
    expect(teacherCluster("DRA. CLAUDIA SOLEDAD HERRERA OLIVA")).toBe(
      teacherCluster("Claudia Soledad Herrera Oliva"),
    );
    expect(sameTeacher("Julian Aguilar Duque", "M.I. Julian Israel Aguilar Duque")).toBe(true);
    expect(sameTeacher("Julian Aguilar Duque", "Juliana Lopez")).toBe(false);
    expect(preferGivenNameFirst("Arroyo Cossio Arturo Julian")).toBe("Arturo Julian Arroyo Cossio");
    expect(preferGivenNameFirst("Julian Aguilar Duque", "Aguilar Duque Julian")).toBe("Julian Aguilar Duque");
  });

  it("merges title-stripped duplicates into one ranking cluster", () => {
    const aguilar = rankingProfessors.filter((professor) =>
      sameTeacher(professor.name, "Julian Aguilar Duque") || sameTeacher(professor.key, "Julian Aguilar Duque"));
    expect(aguilar).toHaveLength(1);
    expect(aguilar[0]?.name).not.toMatch(/\bM\.?I\.?\b/i);
    expect(aguilar[0]?.name).toBe(aguilar[0]?.name.replace(/(^|\s)\S/g, (letter) => letter.toLocaleUpperCase("es-MX")));
    expect(new Set(rankingProfessors.map((professor) => teacherCluster(professor.key))).size).toBe(rankingProfessors.length);
  });
});

describe("teacher query index", () => {
  it("still matches last-first names and course tokens after a first-token lookup", () => {
    const entries = [
      { name: "GARCIA LOPEZ EDGAR JOSUE", courses: ["Intervención comunicativa en el espacio público"] },
      { name: "IBANEZ BADILLO JULIETA J", courses: ["Implementación y evaluación de proyectos de comunicación"] },
      { name: "BEDOLLA HUERTA BRENDA BEATRIZ", courses: ["Radio digital y podcast"] },
      { name: "Ana Perez", courses: ["Cálculo"] },
      { name: "Julian Aguilar Duque", courses: [] },
    ];
    const index = createTeacherQueryIndex();
    entries.forEach((entry, id) => indexTeacherQueryEntry(index, id, [entry.name], entry.courses));
    expect(teacherQueryCandidateIds(index, "edgar garcia")).toContain(0);
    expect(matchesTeacherQuery(entries[0].name, entries[0].courses, "edgar garcia")).toBe(true);
    expect(teacherQueryCandidateIds(index, "julieta ibanez")).toContain(1);
    expect(matchesTeacherQuery(entries[1].name, entries[1].courses, "julieta ibanez")).toBe(true);
    expect(teacherQueryCandidateIds(index, "bedolla radio")).toContain(2);
    expect(matchesTeacherQuery(entries[2].name, entries[2].courses, "bedolla radio")).toBe(true);
    expect(teacherQueryCandidateIds(index, "j")).toEqual([4]);
    expect(teacherQueryCandidateIds(index, "j")).not.toContain(3);
  });
});
