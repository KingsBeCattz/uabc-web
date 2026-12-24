import { describe, expect, it } from "vitest";
import { cleanTeacherName, teacherCluster } from "./teacher-names";

describe("cleanTeacherName", () => {
  it("strips employee numbers, leftover titles and school labels", () => {
    expect(cleanTeacherName("11114 VALENZUELA ROBLES MIGUEL ESTEBAN")).toBe("VALENZUELA ROBLES MIGUEL ESTEBAN");
    expect(cleanTeacherName("a la Actualidad 32921 GAMBOA HERNANDEZ JOCELYN")).toBe("GAMBOA HERNANDEZ JOCELYN");
    expect(cleanTeacherName("Uabc Fac. Enfermeria Tapia")).toBe("Tapia");
    expect(cleanTeacherName("tapia uabc fac. enfermeria")).toBe("tapia");
    expect(cleanTeacherName("DRA. CLAUDIA SOLEDAD HERRERA OLIVA")).toBe("CLAUDIA SOLEDAD HERRERA OLIVA");
    expect(cleanTeacherName("Vacante")).toBe("");
    expect(cleanTeacherName("POR ASIGNAR")).toBe("");
  });

  it("keeps the same person after stripping a control number", () => {
    expect(teacherCluster("11114 VALENZUELA ROBLES MIGUEL ESTEBAN")).toBe(
      teacherCluster("VALENZUELA ROBLES MIGUEL ESTEBAN"),
    );
    expect(teacherCluster("DRA. CLAUDIA SOLEDAD HERRERA OLIVA")).toBe(
      teacherCluster("Claudia Soledad Herrera Oliva"),
    );
  });
});
