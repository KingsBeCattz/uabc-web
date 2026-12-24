import { academicOptions } from "./academic-offer";

export const RANKING_EMPTY_SEARCH_MESSAGE = "No encontramos profesores con esa búsqueda.";
export const RANKING_SUGGEST_PROFESSOR_CTA = "Sugerir este profesor";

export type ProfessorReportInput = {
  name: string;
  campus: string;
  faculty: string;
  courses: string[];
};

export function rankingEmptySearchCta(query: string, hitCount: number) {
  const name = query.trim();
  if (!name || hitCount > 0) return null;
  return {
    message: RANKING_EMPTY_SEARCH_MESSAGE,
    cta: RANKING_SUGGEST_PROFESSOR_CTA,
    name,
  };
}

export function parseProfessorCourses(value: string) {
  return [...new Set(value.split(/[,;\n]+/).map((item) => item.trim()).filter(Boolean))];
}

export function isKnownAcademicFaculty(campus: string, faculty: string) {
  return academicOptions.some((option) => option.campus === campus && option.faculty === faculty);
}

export function normalizeProfessorReport(input: {
  name?: unknown;
  campus?: unknown;
  faculty?: unknown;
  courses?: unknown;
}): ProfessorReportInput | null {
  const name = typeof input.name === "string" ? input.name.trim().replace(/\s+/g, " ") : "";
  const campus = typeof input.campus === "string" ? input.campus.trim() : "";
  const faculty = typeof input.faculty === "string" ? input.faculty.trim() : "";
  const courses = Array.isArray(input.courses)
    ? [...new Set(input.courses.map((item) => typeof item === "string" ? item.trim().replace(/\s+/g, " ") : "").filter(Boolean))]
    : typeof input.courses === "string" ? parseProfessorCourses(input.courses) : [];
  if (name.length < 3 || name.length > 80) return null;
  if (!isKnownAcademicFaculty(campus, faculty)) return null;
  if (!courses.length || courses.length > 8 || courses.some((course) => course.length < 2 || course.length > 80)) return null;
  return { name, campus, faculty, courses };
}

export function professorReportTicket(report: ProfessorReportInput) {
  const body = [
    `Nombre: ${report.name}`,
    `Campus: ${report.campus}`,
    `Facultad: ${report.faculty}`,
    `Materias: ${report.courses.join(", ")}`,
    "",
    "Sugerido desde el ranking. No aparece en el catálogo hasta que el equipo lo verifique.",
  ].join("\n");
  return {
    subject: `Profesor sugerido: ${report.name}`.slice(0, 100),
    body: body.slice(0, 2000),
  };
}
