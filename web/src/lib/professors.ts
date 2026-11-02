import rawCatalog from "@/data/oferta-2024-2.json";
import { type Offering } from "@/lib/scheduler";

export type Professor = {
  key: string;
  name: string;
  careers: string[];
  courses: string[];
  groups: number;
};

const careerNames: Record<string, string> = {
  BIOINGENIERO: "Bioingeniería",
  "INGENIERO CIVIL": "Ingeniería Civil",
  "INGENIERO EN COMPUTACION": "Ingeniería en Computación",
  "INGENIERO EN MECATRONICA": "Ingeniería en Mecatrónica",
  "INGENIERO INDUSTRIAL": "Ingeniería Industrial",
  "TRONCO COMUN (AREA DE INGENIERIA)": "Tronco común",
};

export function careerName(value: string) {
  return careerNames[value] ?? value;
}

function properName(value: string) {
  return value.toLocaleLowerCase("es-MX").replace(/(^|\s)\S/g, (letter) => letter.toLocaleUpperCase("es-MX"));
}

const grouped = new Map<string, { careers: Set<string>; courses: Set<string>; groups: Set<string> }>();
for (const offering of rawCatalog.ofertas as Offering[]) {
  const key = offering.docente.trim().replace(/\s+/g, " ");
  if (!key || /^(POR ASIGNAR|SIN ASIGNAR|PENDIENTE|DOCENTE)$/i.test(key)) continue;
  const entry = grouped.get(key) ?? { careers: new Set(), courses: new Set(), groups: new Set() };
  entry.careers.add(offering.carrera);
  entry.courses.add(offering.materia);
  entry.groups.add(`${offering.carrera}:${offering.plan}:${offering.grupoPagina}:${offering.clave}`);
  grouped.set(key, entry);
}

export const professors: Professor[] = [...grouped].map(([key, data]) => ({
  key,
  name: properName(key),
  careers: [...data.careers].map(careerName).sort((a, b) => a.localeCompare(b, "es")),
  courses: [...data.courses].sort((a, b) => a.localeCompare(b, "es")),
  groups: data.groups.size,
})).sort((a, b) => a.name.localeCompare(b.name, "es"));

export const professorKeys = new Set(professors.map((professor) => professor.key));
