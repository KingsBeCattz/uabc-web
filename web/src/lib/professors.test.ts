import { describe, expect, it } from "vitest";
import { professors, professorKeys, rankingProfessors } from "./professors";
import { teacherIdentity } from "./teacher-names";
import { importedPrograms } from "./faculty-catalog";

describe("2027 professor index", () => {
  it("includes teachers from imported faculty schedules", () => {
    const teacher = professors.find((entry) => teacherIdentity(entry.key) === teacherIdentity("GARCIA ROMERO CARLOS ALFONSO"));
    expect(teacher).toBeDefined();
    expect(teacher?.locations?.some((location) => location.campus === "Ensenada" && location.faculty === "Facultad de Ciencias Administrativas y Sociales")).toBe(true);
    expect(teacher?.courses.length).toBeGreaterThan(0);
  });

  it("keeps teacher identities unique across source catalogs", () => {
    expect(new Set(professors.map((entry) => teacherIdentity(entry.key))).size).toBe(professors.length);
  });

  it("keeps a teacher in every faculty where the plan lists their classes", () => {
    const teacher = professors.find((entry) => teacherIdentity(entry.key) === teacherIdentity("INDA VELAZQUEZ JESUS ALONSO"));
    const locations = teacher?.locations?.filter((location) => location.campus === "Ensenada") ?? [];
    expect(locations.map((location) => location.faculty)).toContain("Facultad de Ciencias");
    expect(locations.map((location) => location.faculty)).toContain("Facultad de Ciencias Administrativas y Sociales");
    expect(locations.every((location) => location.courses.length > 0)).toBe(true);
  });

  it("indexes every named teacher in the imported 2027 programs", () => {
    const indexed = new Set(professors.map((entry) => teacherIdentity(entry.key)));
    const missing = importedPrograms.flatMap((program) => program.offerings)
      .filter((offering) => offering.docente.trim() && !/^(POR ASIGNAR|SIN ASIGNAR|PENDIENTE|DOCENTE|VACANTE)$/i.test(offering.docente.trim()))
      .filter((offering) => !indexed.has(teacherIdentity(offering.docente)));
    expect(missing).toEqual([]);
  });

  it("allows reviews for all teachers visible in the ranking, including historical ones", () => {
    expect(rankingProfessors.length).toBeGreaterThan(professors.length);
    expect(professorKeys.size).toBe(rankingProfessors.length);
    expect(rankingProfessors.every((professor) => professorKeys.has(professor.key))).toBe(true);
  });
});
