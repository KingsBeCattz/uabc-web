import { describe, expect, it } from "vitest";
import { rankingProfessors } from "./professors";
import { cleanTeacherName, preferGivenNameFirst, sameTeacher, teacherCluster } from "./teacher-names";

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
