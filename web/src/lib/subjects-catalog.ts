import catalog from "../data/subjects-catalog.json";
import curatedAliasMap from "../data/subject-aliases.json";
import { pdfCourseKey } from "./ranking-facets";

export type CatalogSubject = {
  id: string;
  clave: string | null;
  name: string;
  nameKey: string;
};

export type CatalogAlias = {
  alias: string;
  aliasKey: string;
  subjectId: string;
};

export type CareerSubject = {
  career: string;
  campus: string | null;
  faculty: string | null;
  subjectId: string | null;
  clave: string | null;
  semester: number | null;
  elective: boolean;
  source: "schedule" | "curriculum" | "elective";
};

type SubjectsCatalog = {
  generatedAt: string;
  subjects: CatalogSubject[];
  aliases: CatalogAlias[];
  careerSubjects: CareerSubject[];
};

const data = catalog as SubjectsCatalog;

const subjectsById = new Map(data.subjects.map((subject) => [subject.id, subject]));
const subjectsByClave = new Map(
  data.subjects.filter((subject) => subject.clave).map((subject) => [subject.clave as string, subject]),
);
const subjectsByNameKey = new Map(data.subjects.map((subject) => [subject.nameKey, subject]));
const aliasesByKey = new Map(data.aliases.map((alias) => [alias.aliasKey, alias.subjectId]));

/** Compatible with pdfCourseKey in ranking-facets.ts */
export function normalizeSubjectKey(name: string) {
  return pdfCourseKey(name);
}

for (const [alias, targetKey] of Object.entries(curatedAliasMap as Record<string, string>)) {
  const aliasKey = normalizeSubjectKey(alias);
  const target = subjectsByNameKey.get(normalizeSubjectKey(targetKey)) ?? subjectsByNameKey.get(targetKey);
  if (!aliasKey || !target || aliasesByKey.has(aliasKey)) continue;
  aliasesByKey.set(aliasKey, target.id);
}

export function listSubjects() {
  return data.subjects;
}

export function subjectByClave(clave: string) {
  return subjectsByClave.get(String(clave)) ?? null;
}

export function subjectByNameKey(nameKey: string) {
  return subjectsByNameKey.get(nameKey) ?? null;
}

export function subjectById(id: string) {
  return subjectsById.get(id) ?? null;
}

function looksLikeSubjectPart(part: string) {
  const trimmed = part.trim();
  if (trimmed.length < 3) return false;
  if (/^\d+$/.test(trimmed)) return false;
  const letters = trimmed.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, "");
  if (letters.length < 3) return false;
  if (letters.length <= 4 && !/\s/.test(trimmed) && /^[A-ZÁÉÍÓÚÜÑ.]+$/.test(trimmed)) return false;
  return true;
}

function stripSubjectJunk(value: string) {
  return value
    .replace(/\by\s+clases particulares\b/gi, "")
    .replace(/\bclases particulares\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Split MisProfesores-style slash- or comma-joined multi-subject strings when each
 * part looks like its own course title.
 */
export function splitSubjectAliases(raw: string): string[] {
  const value = stripSubjectJunk(raw.trim().replace(/\s+/g, " "));
  if (!value) return [];
  if (value.includes("/")) {
    const parts = value.split(/\s*\/+\s*/).map((part) => stripSubjectJunk(part)).filter(Boolean);
    if (parts.length >= 2 && parts.every(looksLikeSubjectPart)) return parts;
  }
  if (value.includes(",")) {
    const parts = value.split(/\s*,\s*/).map((part) => stripSubjectJunk(part)).filter(Boolean);
    if (parts.length >= 2 && parts.every(looksLikeSubjectPart)) return parts;
  }
  return [value];
}

function distance(a: string, b: string) {
  const maxGap = a.length >= 12 ? 3 : 2;
  if (Math.abs(a.length - b.length) > maxGap) return maxGap + 1;
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + Number(a[i - 1] !== b[j - 1]));
      previous = above;
    }
  }
  return row[b.length];
}

function fuzzySubject(nameKey: string) {
  if (nameKey.length < 6) return null;
  const maxGap = nameKey.length >= 12 ? 3 : 2;
  let best: CatalogSubject | null = null;
  let bestDistance = maxGap + 1;
  for (const subject of data.subjects) {
    if (/^materia\d+$/.test(subject.nameKey)) continue;
    if (Math.abs(subject.nameKey.length - nameKey.length) > maxGap) continue;
    const gap = distance(nameKey, subject.nameKey);
    if (gap < bestDistance) {
      bestDistance = gap;
      best = subject;
    }
  }
  return bestDistance <= maxGap ? best : null;
}

/** Truncated MisProfesores titles that uniquely prefix a catalog subject. */
function prefixSubject(nameKey: string) {
  if (nameKey.length < 8) return null;
  const hits = data.subjects.filter((subject) =>
    !/^materia\d+$/.test(subject.nameKey)
    && subject.nameKey.startsWith(nameKey)
    && subject.nameKey.length >= nameKey.length + 2);
  if (hits.length === 1) return hits[0];
  if (hits.length > 1) {
    hits.sort((a, b) => a.nameKey.length - b.nameKey.length);
    const close = hits.filter((subject) => subject.nameKey.length <= nameKey.length + 14);
    if (close.length === 1) return close[0];
  }
  return null;
}

function wordSubject(raw: string) {
  const words = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]{4,}/g) ?? [];
  if (words.length < 2) return null;
  const hits = data.subjects.filter((subject) =>
    !/^materia\d+$/.test(subject.nameKey) && words.every((word) => subject.nameKey.includes(word)));
  return hits.length === 1 ? hits[0] : null;
}

function resolveSubject(part: string): CatalogSubject | null {
  const key = normalizeSubjectKey(part);
  if (!key) return null;
  const aliasId = aliasesByKey.get(key);
  if (aliasId) return subjectsById.get(aliasId) ?? null;
  const exact = subjectsByNameKey.get(key);
  if (exact) return exact;
  return prefixSubject(key) ?? fuzzySubject(key) ?? wordSubject(part);
}

/** Official schedule PDFs often omit accents; prefer the complete Spanish title. */
const COMPLETE_DISPLAY_NAMES: Record<string, string> = {
  calculo: "Cálculo",
  calculoavanzado: "Cálculo Avanzado",
  calculointegral: "Cálculo Integral",
  calculovectorial: "Cálculo Vectorial",
  calculodiferencial: "Cálculo Diferencial",
  calculomultivariable: "Cálculo Multivariable",
  etica: "Ética",
  metodosnumericos: "Métodos Numéricos",
  algebra: "Álgebra",
  algebralineal: "Álgebra Lineal",
  algebrasuperior: "Álgebra Superior",
  fisica: "Física",
  quimica: "Química",
  quimicageneral: "Química General",
  estadistica: "Estadística",
  logica: "Lógica",
  genetica: "Genética",
  biologia: "Biología",
  microbiologia: "Microbiología",
  bioquimica: "Bioquímica",
  inglesi: "Inglés I",
  inglesii: "Inglés II",
  estructurasocioeconomicademexico: "Estructura Socioeconómica de México",
  comunicacionoralyescrita: "Comunicación Oral y Escrita",
  introduccionalaadministracion: "Introducción a la Administración",
  desarrollohumano: "Desarrollo Humano",
  criticashermenuticas: "Críticas Hermenéuticas",
  criticashermeneuticas: "Críticas Hermenéuticas",
};

export function completeSubjectDisplayName(subject: CatalogSubject) {
  return COMPLETE_DISPLAY_NAMES[subject.nameKey] ?? subject.name;
}

/** Accents for a known title, without mapping it onto a different course. */
export function accentedSubjectTitle(raw: string) {
  const key = normalizeSubjectKey(raw);
  return key ? COMPLETE_DISPLAY_NAMES[key] ?? null : null;
}

/**
 * Map a raw MisProfesores subject string (including slash-/comma-joined titles) to the
 * best canonical catalog names. Returns null when nothing matches.
 */
export function canonicalSubjectName(raw: string): string | null {
  const parts = splitSubjectAliases(raw);
  if (!parts.length) return null;
  const resolved = parts.map((part) => {
    const subject = resolveSubject(part);
    return subject ? completeSubjectDisplayName(subject) : null;
  });
  if (resolved.every((name) => name == null)) return null;
  if (parts.length === 1) return resolved[0];
  const matched = resolved.filter((name): name is string => Boolean(name));
  return matched.length ? matched.join(" / ") : null;
}

/** Only complete catalog titles — unmatched raw fragments are dropped. */
export function resolveCanonicalSubjectNames(raw: string): string[] {
  const names: string[] = [];
  const seen = new Set<string>();
  for (const part of splitSubjectAliases(raw)) {
    const subject = resolveSubject(part);
    if (!subject || seen.has(subject.id)) continue;
    seen.add(subject.id);
    names.push(completeSubjectDisplayName(subject));
  }
  return names;
}

export const subjectsCatalogMeta = {
  generatedAt: data.generatedAt,
  subjectCount: data.subjects.length,
  aliasCount: data.aliases.length + Object.keys(curatedAliasMap).length,
  careerSubjectCount: data.careerSubjects.length,
};
