import { describe, expect, it } from "vitest";
import { courseElectiveForCareer, coursePeriodUnitForCareer, courseSemesterForCareer, curriculumTitlesForFaculty, curriculumTitlesForOption } from "./curriculum";
import { coursesForCareer } from "./scheduler";
import type { Course } from "./scheduler";

const course = (clave: string) => ({ clave, materia: "Materia", bundles: [] }) as Course;

describe("semester lookup", () => {
  it("keeps a career's official mapping when programs disagree", () => {
    expect(courseSemesterForCareer("INGENIERO CIVIL", course("33552"))).toBe(4);
    expect(courseSemesterForCareer("OTRA CARRERA", course("33552"))).toBeNull();
  });

  it("reuses a shared code only when all curricula agree", () => {
    expect(courseSemesterForCareer("INGENIERÍA CIVIL · Ensenada", course("33523"))).toBe(1);
    expect(courseSemesterForCareer("SIN PLAN", course("99999"))).toBeNull();
  });

  it("uses the published maps for the newly imported science schedules", () => {
    const biology = "Biología · Ensenada";
    expect(coursesForCareer(biology).some((item) => item.clave === "55887")).toBe(true);
    expect(courseSemesterForCareer(biology, course("55887"))).toBe(1);
    expect(courseSemesterForCareer(biology, course("28212"))).toBe(3);
    expect(courseElectiveForCareer(biology, course("28247"))).toBe(true);
    expect(courseSemesterForCareer(biology, course("28247"))).toBeNull();
  });

  it("separates published FPIE electives from required semesters", () => {
    const career = "Licenciatura en Psicopedagogía · Mexicali";
    expect(courseSemesterForCareer(career, course("41183"))).toBe(1);
    expect(courseElectiveForCareer(career, course("44470"))).toBe(true);
    expect(courseSemesterForCareer(career, course("44470"))).toBeNull();
  });

  it("uses the revised 2027 science core without mixing its 2017 plan", () => {
    const career = "Tronco común de Ciencias Exactas · Ensenada";
    expect(courseSemesterForCareer(career, course("55733"))).toBe(1);
    expect(courseSemesterForCareer(career, course("23824"))).toBeNull();
  });

  it("marks named optional subjects from the official degree plan", () => {
    const career = "Ingeniería Industrial · Tijuana";
    expect(courseElectiveForCareer(career, course("34941"))).toBe(true);
    expect(courseElectiveForCareer(career, course("33537"))).toBe(false);
  });

  it("keeps Valle de las Palmas and FCQI curricula separate", () => {
    const valle = "Ingeniería Industrial · Valle de las Palmas";
    expect(courseSemesterForCareer(valle, course("33538"))).toBe(3);
    expect(courseElectiveForCareer(valle, course("34942"))).toBe(true);
    expect(courseSemesterForCareer("Ingeniería en Software y Tecnologías Emergentes · Valle de las Palmas", course("40028"))).toBe(8);
    expect(courseSemesterForCareer("Ingeniería en Software y Tecnologías Emergentes · Tijuana", course("40028"))).toBeNull();
  });

  it("imports FCITEC design groups and identifies their optional subjects", () => {
    const graphic = "Diseño Gráfico · Valle de las Palmas";
    expect(coursesForCareer(graphic).some((item) => item.clave === "40091")).toBe(true);
    expect(courseSemesterForCareer(graphic, course("40091"))).toBe(3);
    expect(courseElectiveForCareer(graphic, { ...course("40129"), materia: "Caligrafía y Lettering (optativa)" })).toBe(true);
    expect(courseElectiveForCareer(graphic, { ...course("40131"), materia: "Maquetación" })).toBe(true);
    expect(courseSemesterForCareer("Diseño Industrial · Valle de las Palmas", course("40150"))).toBe(3);
  });

  it("exposes official Artes Visuales and Teatro titles for Tijuana ranking", () => {
    const visuales = curriculumTitlesForOption({
      campus: "Tijuana", faculty: "Facultad de Artes", career: "Licenciatura en Artes Visuales",
    });
    expect(visuales.length).toBeGreaterThan(40);
    expect(visuales.some((title) => /fundamentos del dibujo/i.test(title))).toBe(true);
    const teatro = curriculumTitlesForOption({
      campus: "Tijuana", faculty: "Facultad de Artes", career: "Licenciatura en Teatro",
    });
    expect(teatro.length).toBeGreaterThan(20);
    expect(teatro.some((title) => /práctica escénica/i.test(title))).toBe(true);
    expect(curriculumTitlesForFaculty("Tijuana", "Facultad de Artes").length).toBeGreaterThan(50);
  });

  it("uses cuatrimestres for the online data and AI degree", () => {
    const career = "Ingeniería de Datos e Inteligencia Artificial";
    expect(coursePeriodUnitForCareer(career)).toBe("cuatrimestre");
    expect(courseSemesterForCareer(career, course("52193"))).toBe(1);
    expect(courseSemesterForCareer(career, course("52196"))).toBe(2);
  });

  it("keeps Ciencias de la Educación semester five and the research track", () => {
    for (const career of ["Ciencias de la Educación · Ensenada", "Ciencias de la Educación · Mexicali"]) {
      expect(coursesForCareer(career).some((item) => item.clave === "40419")).toBe(true);
      expect(courseSemesterForCareer(career, course("40419"))).toBe(5);
      expect(courseSemesterForCareer(career, course("40416"))).toBe(5);
      expect(courseSemesterForCareer(career, course("40427"))).toBe(6);
      expect(courseSemesterForCareer(career, course("40433"))).toBe(7);
    }
  });
});
