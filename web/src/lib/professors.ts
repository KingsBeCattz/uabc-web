import { careerName } from "./career-names";
export { careerName };
import rawCatalog from "@/data/oferta-2027-1.json";
import { type Offering } from "@/lib/scheduler";
import { importedPrograms } from "@/lib/faculty-catalog";
import { teacherIdentity } from "@/lib/teacher-names";
import { canonicalPublicProfessorKey } from "@/lib/public-professors";
import { pdfCourseKey, pdfCourseName } from "@/lib/ranking-facets";

export type Professor = {
  key: string;
  name: string;
  careers: string[];
  courses: string[];
  groups: number;
  locations?: { campus: string; faculty: string; courses: string[] }[];
};

export type RankingSubject = { campus: string; faculty: string; key: string; name: string };

function properName(value: string) {
  return value.toLocaleLowerCase("es-MX").replace(/(^|\s)\S/g, (letter) => letter.toLocaleUpperCase("es-MX"));
}

const grouped = new Map<string, { key: string; careers: Set<string>; courses: Set<string>; groups: Set<string>; locationCourses: Map<string, Set<string>> }>();
const originalKeys = new Set<string>();
const sourcedOfferings = [
  ...(rawCatalog.ofertas as Offering[]).map((offering) => ({ offering, campus: rawCatalog.carrerasEnsenada.includes(offering.carrera) ? "Ensenada" : "Mexicali", faculty: rawCatalog.carrerasEnsenada.includes(offering.carrera) ? "Facultad de Ciencias" : "Facultad de Ingeniería", career: careerName(offering.carrera) })),
  ...importedPrograms.flatMap((program) => program.offerings.map((offering) => ({ offering, campus: program.campus, faculty: program.faculty, career: program.name }))),
];
const pdfSubjects = new Map<string, RankingSubject>();
for (const { offering, campus, faculty } of sourcedOfferings) {
  const name = pdfCourseName(offering.materia);
  const key = pdfCourseKey(name);
  if (!key) continue;
  const id = `${campus}:${faculty}:${key}`;
  const previous = pdfSubjects.get(id);
  const labelScore = (label: string) => Number(/[áéíóúñ]/i.test(label)) * 2 + Number(/[a-z]/.test(label) && /[A-Z]/.test(label));
  if (!previous || labelScore(name) > labelScore(previous.name)) pdfSubjects.set(id, { campus, faculty, key, name });
}
export const rankingSubjects = [...pdfSubjects.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));

for (const { offering, campus, faculty, career } of sourcedOfferings) {
  const key = offering.docente.trim().replace(/\s+/g, " ");
  if (!key || /^(POR ASIGNAR|SIN ASIGNAR|PENDIENTE|DOCENTE)$/i.test(key)) continue;
  originalKeys.add(key);
  const identity = teacherIdentity(key);
  const entry = grouped.get(identity) ?? { key, careers: new Set(), courses: new Set(), groups: new Set(), locationCourses: new Map() };
  if (/[áéíóúñ]/i.test(key) && !/[áéíóúñ]/i.test(entry.key)) entry.key = key;
  entry.careers.add(career);
  entry.courses.add(pdfCourseName(offering.materia));
  entry.groups.add(`${offering.carrera}:${offering.plan}:${offering.grupoPagina}:${offering.clave}`);
  const location = JSON.stringify({ campus, faculty });
  const locationCourses = entry.locationCourses.get(location) ?? new Set<string>();
  locationCourses.add(pdfCourseName(offering.materia));
  entry.locationCourses.set(location, locationCourses);
  grouped.set(identity, entry);
}

export const professors: Professor[] = [...grouped.values()].map((data) => ({
  key: data.key,
  name: properName(data.key),
  careers: [...data.careers].sort((a, b) => a.localeCompare(b, "es")),
  courses: [...data.courses].sort((a, b) => a.localeCompare(b, "es")),
  groups: data.groups.size,
  locations: [...data.locationCourses].map(([location, courses]) => ({
    ...(JSON.parse(location) as { campus: string; faculty: string }),
    courses: [...courses].sort((a, b) => a.localeCompare(b, "es")),
  })),
})).sort((a, b) => a.name.localeCompare(b.name, "es"));

export const professorKeys = originalKeys;
const canonicalKeys = new Map([...grouped].map(([identity, professor]) => [identity, professor.key]));
export function canonicalProfessorKey(key: string) {
  return key.startsWith("misprofesores:") ? canonicalPublicProfessorKey(key) : canonicalKeys.get(teacherIdentity(key)) ?? key;
}
