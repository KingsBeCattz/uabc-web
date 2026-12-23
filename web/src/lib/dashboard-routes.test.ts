import { describe, expect, it } from "vitest";
import { dashboardRoutePath, dashboardSectionPath, parseDashboardPath } from "./dashboard-routes";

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
});
