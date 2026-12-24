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
import currentArts from "../data/arts-curricula.json";
import { importedByKey } from "./faculty-catalog";
import { type Course } from "./scheduler";
import { academicOptions } from "./academic-offer";
import { rankingIdentity } from "./ranking-facets";
import { subjectByClave } from "./subjects-catalog";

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
type TitledCurriculum = {
  byCareer?: Record<string, Record<string, CurriculumEntry & { title?: string }>>;
  titlesByCareer?: Record<string, Record<string, string>>;
  namedByCareer?: Record<string, { title: string; elective?: boolean; semester?: number | null }[]>;
  sources?: { career: string; url: string; plan: string }[];
};
const currentDatasets: TitledCurriculum[] = [currentFpie, currentSciences, currentFcqi,
  currentBrochures, currentEngineering, currentAdditional, currentMexicali,
  currentDesign, currentMissing, currentArts];
const currentCurricula: Record<string, Record<string, CurriculumEntry>> = {};
const titlesByCareer: Record<string, Record<string, string>> = {};
const namedByCareer: Record<string, { title: string; elective?: boolean }[]> = {};
for (const dataset of currentDatasets) {
  for (const [career, courses] of Object.entries(dataset.byCareer ?? {})) {
    currentCurricula[career] = { ...currentCurricula[career], ...courses };
    for (const [clave, item] of Object.entries(courses)) {
      if (item?.title) {
        titlesByCareer[career] = { ...titlesByCareer[career], [clave]: item.title };
      }
    }
  }
  for (const [career, titles] of Object.entries(dataset.titlesByCareer ?? {})) {
    titlesByCareer[career] = { ...titlesByCareer[career], ...titles };
  }
  for (const [career, named] of Object.entries(dataset.namedByCareer ?? {})) {
    namedByCareer[career] = [...(namedByCareer[career] ?? []), ...named];
  }
}
currentCurricula[quarterlyCareer] = quarterlyFirst;
function currentEntry(career: string, key: string): CurriculumEntry | undefined {
  const direct = currentCurricula[career]?.[key];
  if (direct) return direct;
  const core = importedByKey.get(career)?.core;
  if (core && core !== career) return currentCurricula[core]?.[key];
  return undefined;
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
  const current = [...currentDatasets.flatMap((dataset) => dataset.sources ?? []), ...currentElectives.sources].find(source => source.career === career);
  if (current) return current;
  return stageData.fuentes.find((source) => source.carrera === career);
}

function careerCore(value: string) {
  const key = rankingIdentity(value.replace(/\u200b/g, "").split("·")[0] ?? value);
  return key
    .replace(/^(licenciaturaen|licenciatura|licenciadoen|licenciado)/, "")
    .replace(/^(ingenieroen|ingenieraen|ingenieriaen|ingenieria)/, "");
}

function campusFromCareerKey(career: string) {
  const parts = career.split("·").map((part) => part.trim());
  return parts.length > 1 ? parts[1] : null;
}

function campusMatchesOption(careerCampus: string | null, optionCampus: string) {
  if (!careerCampus) return true;
  if (careerCampus === optionCampus) return true;
  return careerCampus === "Valle de las Palmas" && optionCampus === "Tijuana";
}

function usableCurriculumTitle(value: string | null | undefined) {
  const title = value?.trim();
  if (!title || /^materia\s*\d+$/i.test(title)) return null;
  return title;
}

/** Official course titles for one academic-offer option (claves resolved via catalog when needed). */
export function curriculumTitlesForOption(option: { campus: string; faculty: string; career: string }) {
  const core = careerCore(option.career);
  if (!core) return [];
  const seen = new Set<string>();
  const titles: string[] = [];
  const add = (raw: string | null | undefined) => {
    const title = usableCurriculumTitle(raw);
    if (!title) return;
    const key = rankingIdentity(title);
    if (!key || seen.has(key)) return;
    seen.add(key);
    titles.push(title);
  };
  for (const career of Object.keys(currentCurricula)) {
    if (careerCore(career) !== core) continue;
    if (!campusMatchesOption(campusFromCareerKey(career), option.campus)) continue;
    for (const [clave, item] of Object.entries(currentCurricula[career] ?? {})) {
      add(titlesByCareer[career]?.[clave] ?? (item as { title?: string }).title ?? subjectByClave(clave)?.name);
    }
    for (const row of namedByCareer[career] ?? []) add(row.title);
  }
  for (const career of Object.keys(namedByCareer)) {
    if (currentCurricula[career] || careerCore(career) !== core) continue;
    if (!campusMatchesOption(campusFromCareerKey(career), option.campus)) continue;
    for (const row of namedByCareer[career] ?? []) add(row.title);
  }
  return titles;
}

export function curriculumTitlesForFaculty(campus: string, faculty: string) {
  const seen = new Set<string>();
  const titles: string[] = [];
  for (const option of academicOptions.filter((item) => item.campus === campus && item.faculty === faculty)) {
    for (const title of curriculumTitlesForOption(option)) {
      const key = rankingIdentity(title);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      titles.push(title);
    }
  }
  return titles;
}
