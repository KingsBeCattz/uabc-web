import { careerName } from "./career-names";
export { careerName };
import rawCatalog from "@/data/oferta-2027-1.json";
import { type Offering } from "@/lib/scheduler";
import { teacherIdentity } from "@/lib/teacher-names";
import { canonicalPublicProfessorKey } from "@/lib/public-professors";

export type Professor = {
  key: string;
  name: string;
  careers: string[];
  courses: string[];
  groups: number;
};

function properName(value: string) {
  return value.toLocaleLowerCase("es-MX").replace(/(^|\s)\S/g, (letter) => letter.toLocaleUpperCase("es-MX"));
}

const grouped = new Map<string, { key: string; careers: Set<string>; courses: Set<string>; groups: Set<string> }>();
const originalKeys = new Set<string>();
for (const offering of rawCatalog.ofertas as Offering[]) {
  const key = offering.docente.trim().replace(/\s+/g, " ");
  if (!key || /^(POR ASIGNAR|SIN ASIGNAR|PENDIENTE|DOCENTE)$/i.test(key)) continue;
  originalKeys.add(key);
  const identity = teacherIdentity(key);
  const entry = grouped.get(identity) ?? { key, careers: new Set(), courses: new Set(), groups: new Set() };
  if (/[áéíóúñ]/i.test(key) && !/[áéíóúñ]/i.test(entry.key)) entry.key = key;
  entry.careers.add(offering.carrera);
  entry.courses.add(offering.materia);
  entry.groups.add(`${offering.carrera}:${offering.plan}:${offering.grupoPagina}:${offering.clave}`);
  grouped.set(identity, entry);
}

export const professors: Professor[] = [...grouped.values()].map((data) => ({
  key: data.key,
  name: properName(data.key),
  careers: [...data.careers].map(careerName).sort((a, b) => a.localeCompare(b, "es")),
  courses: [...data.courses].sort((a, b) => a.localeCompare(b, "es")),
  groups: data.groups.size,
})).sort((a, b) => a.name.localeCompare(b.name, "es"));

export const professorKeys = originalKeys;
const canonicalKeys = new Map([...grouped].map(([identity, professor]) => [identity, professor.key]));
export function canonicalProfessorKey(key: string) {
  return key.startsWith("misprofesores:") ? canonicalPublicProfessorKey(key) : canonicalKeys.get(teacherIdentity(key)) ?? key;
}
