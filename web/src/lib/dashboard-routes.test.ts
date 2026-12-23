import { describe, expect, it } from "vitest";
import { dashboardRoutePath, dashboardSectionPath, parseDashboardPath, professorNumber, publicPostPath, publicProfilePath, publicProfessorPath } from "./dashboard-routes";
import { rankingProfessors } from "./professors";
import { publicProfessorIndex } from "./public-professors";

describe("dashboard URLs", () => {
  it("gives every dashboard section a stable path", () => {
    expect(dashboardSectionPath("feed")).toBe("/dashboard/feed");
    expect(dashboardSectionPath("horarios")).toBe("/dashboard/mis-horarios");
    expect(parseDashboardPath("/dashboard/ranking")).toEqual({ kind: "section", section: "profesores" });
  });

  it("round-trips links to posts, users, and professors", () => {
    for (const route of [
      { kind: "post", id: "post-123" },
      { kind: "user", id: "user-456" },
      { kind: "professor", id: "misprofesores:7" },
    ] as const) {
      expect(parseDashboardPath(dashboardRoutePath(route))).toEqual(route);
    }
  });

  it("rejects unknown and malformed routes", () => {
    expect(parseDashboardPath("/dashboard/unknown")).toBeNull();
    expect(parseDashboardPath("/dashboard/posts/%ZZ")).toBeNull();
    expect(parseDashboardPath("/dashboard/posts/a/b")).toBeNull();
  });

  it("uses readable public paths and stable professor numbers", () => {
    expect(publicPostPath(42)).toBe("/status/42");
    expect(publicProfilePath("luna.puente")).toBe("/profile/luna.puente");
    expect(publicProfessorPath("misprofesores:7")).toBe(`/profesor/${professorNumber("misprofesores:7")}`);
    expect(professorNumber("misprofesores:7")).toMatch(/^\d{1,12}$/);
  });

  it("does not give two catalog professors the same number", () => {
    const keys = new Set([
      ...rankingProfessors.map((professor) => professor.key),
      ...publicProfessorIndex.map((professor) => `misprofesores:${professor.id}`),
    ]);
    expect(new Set([...keys].map(professorNumber)).size).toBe(keys.size);
  });
});
