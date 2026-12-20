import { importedByKey, importedPrograms, legacyPrograms } from "./faculty-catalog";
import rawCatalog from "../data/oferta-2027-1.json";
import { teacherIdentity } from "./teacher-names";

export type Day = "lunes" | "martes" | "miercoles" | "jueves" | "viernes" | "sabado" | "domingo";
export type Session = { dia: Day; inicio: string; fin: string };
export type Offering = {
  id: string;
  carrera: string;
  plan: string;
  grupoPagina: string;
  clave: string;
  control: string;
  materia: string;
  docente: string;
  tipo: "C" | "T" | "L" | "P";
  capacidad: number | null;
  salon: string | null;
  sesiones: Session[];
  paginaPdf: number;
};
export type Bundle = {
  id: string;
  clave: string;
  materia: string;
  carrera: string;
  plan: string;
  grupoPagina: string;
  components: Offering[];
  controls: string[];
  primaryControl: string;
  sessions: Session[];
  sourcePages: number[];
};
export type Course = { clave: string; materia: string; bundles: Bundle[] };
export type CourseTeacher = { name: string; groupCount: number };
export type Deviation = { earlyMinutes: number; lateMinutes: number; dayOffMinutes: number; freeBlockMinutes: number; totalMinutes: number; startShiftMinutes: number; endShiftMinutes: number };
export type Plan = { id: string; bundles: Bundle[]; score: number; gapMinutes: number; campusMinutes: number; daysUsed: number; deviation?: Deviation };
export type Preferences = {
  start: string;
  end: string;
  blockedDay: Day | "ninguno";
  freeStart: string;
  freeEnd: string;
  requireFreeBlock: boolean;
};
export type SolveResult = {
  plans: Plan[];
  explored: number;
  capped: boolean;
  explanation?: string;
  suggestions?: { removeKeys: string[]; removeNames: string[] }[];
  relaxed?: boolean;
  engine: "Google OR-Tools CP-SAT" | "UABC Workers";
};

export const commonCareer = "TRONCO COMUN (AREA DE INGENIERIA)";
export const maxSelectedCourses = 7;
// Keep older selections addressable when reopening a saved schedule.
export const programs = [...legacyPrograms, ...importedByKey.keys()];
export const careers = programs.filter(name => !name.toUpperCase().startsWith("TRONCO"));
export const catalogMeta = {
  period: rawCatalog.periodo,
  source: rawCatalog.fuente,
  date: rawCatalog.fechaDocumento,
  rawRows: rawCatalog.filasExtraidas,
  offerings: rawCatalog.ofertas.length + importedPrograms.reduce((count, p) => count + p.offerings.length, 0),
};
export const weekdays: Day[] = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const allOfferings = [...rawCatalog.ofertas as Offering[], ...importedPrograms.flatMap(p => p.offerings)];

function groupIdentity(bundle: Bundle): string {
  return `${bundle.carrera}:${bundle.plan}:${bundle.grupoPagina}`;
}

export function offeredGroupCount(course: Course): number {
  return new Set(course.bundles.map(groupIdentity)).size;
}

export function bundleTeacherNames(bundle: Bundle): string[] {
  const names = new Map<string, string>();
  for (const component of bundle.components) {
    const name = component.docente.trim().replace(/\s+/g, " ");
    if (name && !names.has(teacherIdentity(name))) names.set(teacherIdentity(name), name);
  }
  return [...names.values()];
}

export function teachersForCourse(course: Course): CourseTeacher[] {
  const groups = new Map<string, { name: string; offered: Set<string> }>();
  for (const bundle of course.bundles) {
    for (const name of bundleTeacherNames(bundle)) {
      const identity = teacherIdentity(name);
      const entry = groups.get(identity) ?? { name, offered: new Set<string>() };
      if (/[áéíóúñ]/i.test(name) && !/[áéíóúñ]/i.test(entry.name)) entry.name = name;
      entry.offered.add(groupIdentity(bundle));
      groups.set(identity, entry);
    }
  }
  return [...groups.values()].map(({ name, offered }) => ({ name, groupCount: offered.size }))
    .sort((left, right) => left.name.localeCompare(right.name, "es"));
}

export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function sameSession(a: Session, b: Session): boolean {
  return a.dia === b.dia && a.inicio === b.inicio && a.fin === b.fin;
}

export function overlaps(a: Session, b: Session): boolean {
  return a.dia === b.dia && toMinutes(a.inicio) < toMinutes(b.fin) && toMinutes(b.inicio) < toMinutes(a.fin);
}

function bundleFromComponents(groupKey: string, components: Offering[]): Bundle | null {
  const sessions: Session[] = [];
  for (const component of components) {
    for (const session of component.sesiones) {
      if (!weekdays.includes(session.dia)) return null;
      if (sessions.some((existing) => sameSession(existing, session))) continue;
      if (sessions.some((existing) => overlaps(existing, session))) return null;
      sessions.push(session);
    }
  }
  if (!sessions.length) return null;
  const first = components[0];
  const primary = components.find((component) => component.tipo === "T")
    ?? components.find((component) => component.tipo === "C") ?? components[0];
  return {
    id: `${groupKey}:${[...new Set(components.map((component) => component.control))].join("-")}`,
    clave: first.clave,
    materia: first.materia,
    carrera: first.carrera,
    plan: first.plan,
    grupoPagina: first.grupoPagina,
    components,
    controls: [...new Set(components.map((component) => component.control))],
    primaryControl: primary.control,
    sessions: sessions.sort((a, b) => weekdays.indexOf(a.dia) - weekdays.indexOf(b.dia) || toMinutes(a.inicio) - toMinutes(b.inicio)),
    sourcePages: [...new Set(components.map((component) => component.paginaPdf))],
  };
}

function cartesian<T>(groups: T[][]): T[][] {
  return groups.reduce<T[][]>((products, group) => products.flatMap((product) => group.map((item) => [...product, item])), [[]]);
}

const catalogByCareer = new Map<string, Course[]>();

/** The PDF lists C/T/L/P separately; options combine one control per present type within a page group. */
export function coursesForCareer(career: string): Course[] {
  const cached = catalogByCareer.get(career);
  if (cached) return cached;
  if (!programs.includes(career)) return [];
  const sciences = importedByKey.get(career)?.faculty === "Facultad de Ciencias";
  const pedagogy = importedByKey.get(career)?.faculty === "Facultad de Pedagogía e Innovación Educativa";
  const core = sciences && !career.startsWith("Tronco común")
    ? `${career.startsWith("Biología") ? "Tronco común de Ciencias Naturales" : "Tronco común de Ciencias Exactas"} · Ensenada`
    : pedagogy && !career.startsWith("Tronco común") ? "Tronco común de Pedagogía · Mexicali"
    : importedByKey.get(career)?.core ?? (career.startsWith("TRONCO COMUN") ? career : rawCatalog.carrerasEnsenada.includes(career)
    ? (career === "BIOLOGO" ? "TRONCO COMUN DE CIENCIAS NATURALES" : "TRONCO COMUN DE CIENCIAS EXACTAS")
    : commonCareer);
  const groups = new Map<string, Offering[]>();
  for (const offering of allOfferings) {
    if (offering.carrera !== career && offering.carrera !== core) continue;
    const key = `${offering.carrera}:${offering.plan}:${offering.grupoPagina}:${offering.clave}`;
    groups.set(key, [...(groups.get(key) ?? []), offering]);
  }
  const byCourse = new Map<string, Course>();
  for (const [groupKey, offerings] of groups) {
    const byType = new Map<string, Map<string, Offering[]>>();
    for (const offering of offerings) {
      const controls = byType.get(offering.tipo) ?? new Map<string, Offering[]>();
      const control = offering.control || offering.id;
      controls.set(control, [...(controls.get(control) ?? []), offering]);
      byType.set(offering.tipo, controls);
    }
    const typeGroups = ["C", "T", "L", "P"].filter((type) => byType.has(type))
      .map((type) => [...byType.get(type)!.values()]);
    const combos = cartesian(typeGroups);
    for (const combination of combos) {
      const bundle = bundleFromComponents(groupKey, combination.flat());
      if (!bundle) continue;
      const course = byCourse.get(bundle.clave) ?? { clave: bundle.clave, materia: bundle.materia, bundles: [] };
      course.bundles.push(bundle);
      byCourse.set(bundle.clave, course);
    }
  }
  const courses = [...byCourse.values()].sort((a, b) => a.materia.localeCompare(b.materia, "es"));
  catalogByCareer.set(career, courses);
  return courses;
}
