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

export function courseStageForCareer(career: string, course: Course): CourseStage {
  const mapped = (stageData.porCarrera as Record<string, Record<string, string>>)[career]?.[course.clave];
  if (mapped === "basica" || mapped === "disciplinaria" || mapped === "terminal") return mapped;
  return "sin-confirmar";
}

export function courseSemesterForCareer(career: string, course: Course): number | null {
  return (semesterData.porCarrera as Record<string, Record<string, number>>)[career]?.[course.clave] ?? null;
}

export function curriculumSourceForCareer(career: string) {
  return stageData.fuentes.find((source) => source.carrera === career);
}
