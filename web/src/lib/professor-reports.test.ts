import { describe, expect, it } from "vitest";
import {
  RANKING_EMPTY_SEARCH_MESSAGE,
  RANKING_SUGGEST_PROFESSOR_CTA,
  normalizeProfessorReport,
  professorReportTicket,
  rankingEmptySearchCta,
} from "./professor-reports";

describe("ranking empty search CTA", () => {
  it("offers a ticket CTA when the typeahead has no professors", () => {
    expect(rankingEmptySearchCta("alviua", 0)).toEqual({
      message: RANKING_EMPTY_SEARCH_MESSAGE,
      cta: RANKING_SUGGEST_PROFESSOR_CTA,
      name: "alviua",
    });
    expect(rankingEmptySearchCta("julian", 3)).toBeNull();
    expect(rankingEmptySearchCta("   ", 0)).toBeNull();
  });

  it("builds a support ticket without adding the professor to ranking", () => {
    const report = normalizeProfessorReport({
      name: "Alviua",
      campus: "Ensenada",
      faculty: "Facultad de Ciencias",
      courses: ["Cálculo diferencial"],
    });
    expect(report).toEqual({
      name: "Alviua",
      campus: "Ensenada",
      faculty: "Facultad de Ciencias",
      courses: ["Cálculo diferencial"],
    });
    const ticket = professorReportTicket(report!);
    expect(ticket.subject).toBe("Profesor sugerido: Alviua");
    expect(ticket.body).toContain("Campus: Ensenada");
    expect(ticket.body).toContain("No aparece en el catálogo");
    expect(normalizeProfessorReport({ name: "Al", campus: "Ensenada", faculty: "Facultad de Ciencias", courses: ["Cálculo"] })).toBeNull();
  });
});
