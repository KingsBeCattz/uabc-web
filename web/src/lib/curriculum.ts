import stageData from "../data/etapas-2024-2.json";
import semesterData from "../data/semestres-2024-2.json";
import currentFpie from "../data/curricula-2027-1.json";
import currentSciences from "../data/sciences-curricula.json";
import currentFcqi from "../data/fcqi-curricula.json";
import currentBrochures from "../data/brochure-curricula.json";
import currentEngineering from "../data/engineering-curricula.json";
import currentElectives from "../data/cgfp-electives.json";
import currentAdditional from "../data/additional-curricula.json";
import currentMexicali from "../data/mexicali-curricula.json";
import currentDesign from "../data/design-curricula.json";
import currentMissing from "../data/missing-curricula.json";
import { type Course } from "./scheduler";

export type CourseStage = "basica" | "disciplinaria" | "terminal" | "sin-confirmar";

export const courseStages: { id: CourseStage; title: string }[] = [
  { id: "basica", title: "Etapa básica" },
  { id: "disciplinaria", title: "Etapa disciplinaria" },
  { id: "terminal", title: "Etapa terminal" },
  { id: "sin-confirmar", title: "Etapa por confirmar" },
];

const curricula = semesterData.porCarrera as Record<string, Record<string, number>>;
type CurriculumEntry = { semester: number | null; elective: boolean };
const quarterlyCareer = "Ingeniería de Datos e Inteligencia Artificial";
const quarterlyFirst = Object.fromEntries(["52193", "52194", "52195", "52196", "52197", "52198"]
  .map((code, index) => [code, { semester: index < 3 ? 1 : 2, elective: false }])) as Record<string, CurriculumEntry>;
const currentCurricula: Record<string, Record<string, CurriculumEntry>> = {};
for (const dataset of [currentFpie.byCareer, currentSciences.byCareer, currentFcqi.byCareer,
  currentBrochures.byCareer, currentEngineering.byCareer, currentAdditional.byCareer, currentMexicali.byCareer,
  currentDesign.byCareer, currentMissing.byCareer]) {
  for (const [career, courses] of Object.entries(dataset)) {
    currentCurricula[career] = { ...currentCurricula[career], ...courses };
  }
}
currentCurricula[quarterlyCareer] = quarterlyFirst;
const pedagogyCore = currentFpie.byCareer["Tronco común de Pedagogía · Mexicali"] as Record<string, CurriculumEntry>;
function currentEntry(career: string, key: string): CurriculumEntry | undefined {
  return currentCurricula[career]?.[key] ??
    (career.endsWith("· Mexicali") && career.startsWith("Licenciatura en Docencia") || career === "Licenciatura en Psicopedagogía · Mexicali"
      ? pedagogyCore[key] : undefined);
}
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
  const current = currentEntry(career, course.clave);
  if (current) return current.semester;
  const direct = curricula[career]?.[course.clave];
  if (direct) return direct;
  // An unmatched subject in a current map must not inherit a semester from an
  // unrelated 2024 plan merely because its numeric code is shared.
  if (currentCurricula[career]) return null;
  // A shared course code can be used by several programs. Reuse its semester
  // only when every published curriculum that contains it agrees.
  const known = sharedSemesters.get(course.clave);
  return known?.size === 1 ? [...known][0] : null;
}

export function courseElectiveForCareer(career: string, course: Course): boolean {
  return Boolean((currentElectives.byCareer as Record<string, Record<string, CurriculumEntry>>)[career]?.[course.clave]) ||
    currentEntry(career, course.clave)?.elective === true || /\boptativa\b/i.test(course.materia);
}

export function coursePeriodUnitForCareer(career: string): "semestre" | "cuatrimestre" {
  return career === quarterlyCareer ? "cuatrimestre" : "semestre";
}

export function curriculumSourceForCareer(career: string) {
  if (career === quarterlyCareer) return { career, url: "https://cgfp.uabc.mx/wp-content/uploads/2026/08/MC_Ingenieria-de-Datos-e-Inteligencia-Artificial_07-de-abril-1.svg", plan: "2026-7" };
  const current = [...currentFpie.sources, ...currentSciences.sources, ...currentFcqi.sources, ...currentBrochures.sources, ...currentEngineering.sources, ...currentAdditional.sources, ...currentMexicali.sources, ...currentDesign.sources, ...currentMissing.sources, ...currentElectives.sources].find(source => source.career === career);
  if (current) return current;
  return stageData.fuentes.find((source) => source.carrera === career);
}
