import catalog from "../data/subjects-catalog.json";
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
  // Reject bare abbreviations like "I.O" or "TSII" unless they are longer phrases.
  if (letters.length <= 4 && !/\s/.test(trimmed) && /^[A-ZÁÉÍÓÚÜÑ.]+$/.test(trimmed)) return false;
  return true;
}

/**
 * Split MisProfesores-style slash-joined multi-subject strings when each part
 * looks like its own course title.
 */
export function splitSubjectAliases(raw: string): string[] {
  const value = raw.trim().replace(/\s+/g, " ");
  if (!value.includes("/")) return value ? [value] : [];
  const parts = value.split(/\s*\/+\s*/).map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2) return value ? [value] : [];
  if (!parts.every(looksLikeSubjectPart)) return [value];
  return parts;
}

function distance(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return 3;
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
  if (nameKey.length < 8) return null;
  let best: CatalogSubject | null = null;
  let bestDistance = 3;
  for (const subject of data.subjects) {
    if (/^materia\d+$/.test(subject.nameKey)) continue;
    if (Math.abs(subject.nameKey.length - nameKey.length) > 2) continue;
    const gap = distance(nameKey, subject.nameKey);
    if (gap < bestDistance) {
      bestDistance = gap;
      best = subject;
    }
  }
  return bestDistance <= 2 ? best : null;
}

/**
 * Map a raw MisProfesores subject string (including slash-joined titles) to the
 * best canonical catalog names. Returns null when nothing matches.
 */
export function canonicalSubjectName(raw: string): string | null {
  const parts = splitSubjectAliases(raw);
  if (!parts.length) return null;
  const resolved = parts.map((part) => {
    const key = normalizeSubjectKey(part);
    if (!key) return null;
    const aliasId = aliasesByKey.get(key);
    if (aliasId) return subjectsById.get(aliasId)?.name ?? null;
    const exact = subjectsByNameKey.get(key);
    if (exact) return exact.name;
    return fuzzySubject(key)?.name ?? null;
  });
  if (resolved.every((name) => name == null)) return null;
  if (parts.length === 1) return resolved[0];
  return resolved.map((name, index) => name ?? parts[index]).join(" / ");
}

export function resolveCanonicalSubjectNames(raw: string): string[] {
  const parts = splitSubjectAliases(raw);
  const names: string[] = [];
  for (const part of parts) {
    const key = normalizeSubjectKey(part);
    if (!key) continue;
    const aliasId = aliasesByKey.get(key);
    const exact = aliasId ? subjectsById.get(aliasId) : subjectsByNameKey.get(key);
    const fuzzy = exact ?? fuzzySubject(key);
    names.push(fuzzy?.name ?? part.trim().replace(/\s+/g, " "));
  }
  return names;
}

export const subjectsCatalogMeta = {
  generatedAt: data.generatedAt,
  subjectCount: data.subjects.length,
  aliasCount: data.aliases.length,
  careerSubjectCount: data.careerSubjects.length,
};
