import stageData from "../data/etapas-2024-2.json";
import semesterData from "../data/semestres-2024-2.json";
import { type Course } from "./scheduler";

export type CourseStage = "basica" | "disciplinaria" | "terminal" | "sin-confirmar";

export const courseStages: { id: CourseStage; title: string }[] = [
  { id: "basica", title: "Etapa básica" },
  { id: "disciplinaria", title: "Etapa disciplinaria" },
  { id: "terminal", title: "Etapa terminal" },
  { id: "sin-confirmar", title: "Etapa por confirmar" },
];

const curricula = semesterData.porCarrera as Record<string, Record<string, number>>;
const sharedSemesters = new Map<string, Set<number>>();
for (const courses of Object.values(curricula)) {
  for (const [key, semester] of Object.entries(courses)) {
    const known = sharedSemesters.get(key) ?? new Set<number>();
    known.add(semester);
    sharedSemesters.set(key, known);
  }
}

export function courseStageForCareer(career: string, course: Course): CourseStage {
  const mapped = (stageData.porCarrera as Record<string, Record<string, string>>)[career]?.[course.clave];
  if (mapped === "basica" || mapped === "disciplinaria" || mapped === "terminal") return mapped;
  return "sin-confirmar";
}

export function courseSemesterForCareer(career: string, course: Course): number | null {
  const direct = curricula[career]?.[course.clave];
  if (direct) return direct;
  // A shared course code can be used by several programs. Reuse its semester
  // only when every published curriculum that contains it agrees.
  const known = sharedSemesters.get(course.clave);
  return known?.size === 1 ? [...known][0] : null;
}

export function curriculumSourceForCareer(career: string) {
  return stageData.fuentes.find((source) => source.carrera === career);
}
