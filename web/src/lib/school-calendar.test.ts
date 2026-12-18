import { describe, expect, it } from "vitest";
import { activitiesAround } from "./school-calendar";

describe("calendario escolar 2026–2027", () => {
  it("muestra las actividades correctas al cierre de diciembre", () => {
    const activities = activitiesAround("2026-12-18");
    expect(activities.next?.title).toBe("Periodo vacacional");
    expect(activities.current?.title).toBe("Cursos intersemestrales");
    expect(activities.previous?.title).toBe("Exámenes extraordinarios");
  });

  it("da prioridad a la reinscripción cuando coincide con otros periodos", () => {
    const activities = activitiesAround("2027-01-14");
    expect(activities.current?.title).toBe("Reinscripción");
    expect(activities.next?.title).toBe("Curso de inducción");
  });
});
