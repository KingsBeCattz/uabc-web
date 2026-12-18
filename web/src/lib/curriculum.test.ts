import { describe, expect, it } from "vitest";
import { courseSemesterForCareer } from "./curriculum";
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
});
