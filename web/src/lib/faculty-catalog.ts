import additional from "../data/additional-2027-1.json";
import registry from "../data/uabc-academic-offer.json";
import legacy from "../data/oferta-2027-1.json";
import { gridPrograms } from "./engineering-catalog";
import { careerName } from "./career-names";
import type { Offering } from "./scheduler";

const extra = additional.map(({ campus, faculty, name, rows, urls }) => {
  const key = `${name} · ${campus}`;
  const offerings = rows.map((row): Offering => ({
    ...row, carrera: key, plan: "", capacidad: null, salon: null,
    id: `${key}-${row.grupoPagina}-${row.control}-${row.clave}`,
    tipo: row.tipo as Offering["tipo"], sesiones: row.sesiones as Offering["sesiones"],
  }));
  return { campus, faculty, key, name, urls, offerings, core: key };
});

export const importedPrograms = [
  ...extra,
  ...gridPrograms.map(p => ({
    ...p, urls: [p.url],
    campus: p.site === "Ensenada" ? "Ensenada" : "Tijuana",
    faculty: p.site === "Ensenada" ? "Facultad de Ingeniería, Arquitectura y Diseño"
      : "Facultad de Ciencias de la Ingeniería y Tecnología, Valle de las Palmas",
  })),
];
export const importedByKey = new Map(importedPrograms.map(p => [p.key, p]));
export const legacyPrograms = legacy.carreras.filter(name => name !== "NIVELACION" && !name.startsWith("MAESTRIA"));
const choices = [...importedPrograms, ...legacyPrograms.map(key => {
  const sciences = legacy.carrerasEnsenada.includes(key);
  return {
    key, name: careerName(key), campus: sciences ? "Ensenada" : "Mexicali",
    faculty: sciences ? "Facultad de Ciencias" : "Facultad de Ingeniería",
  };
})];
const normalize = (name: string) => name.replace(/^Licenciatura en /, "").toLowerCase();
export const campuses = [...new Set(registry.options.map(o => o.campus))];
export const faculties = campuses.flatMap(campus => {
  const options = registry.options.filter(o => o.campus === campus);
  return [...new Set(options.map(o => o.faculty))].map(faculty => {
    const available = choices.filter(o => o.campus === campus && o.faculty === faculty);
    const pending = options.filter(o => o.faculty === faculty &&
      !available.some(p => normalize(p.name) === normalize(o.career)));
    return { campus, faculty, items: [
      ...available.map(({ key, name }) => ({ key, name })),
      ...pending.map(o => ({ key: "", name: o.career })),
    ].sort((a,b) => a.name.localeCompare(b.name, "es")) };
  });
});
