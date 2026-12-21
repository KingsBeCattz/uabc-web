import { resolveCanonicalSubjectNames } from "./subjects-catalog";

type Subject = { name: string; mentions?: number };

function key(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es-MX").replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * Expand MisProfesores subject labels to official catalog titles and drop anything
 * that is not in the curricular/schedule subjects catalog.
 */
export function cleanProfessorCourses(subjects: Subject[]) {
  const canonical = new Map<string, { name: string; mentions: number }>();
  for (const subject of subjects) {
    const raw = subject.name.trim().replace(/\s+/g, " ");
    if (!raw) continue;
    const parts = resolveCanonicalSubjectNames(raw);
    if (!parts.length) continue;
    const share = Math.max(1, Math.floor((subject.mentions ?? 0) / Math.max(1, parts.length)));
    for (const name of parts) {
      const normalized = key(name);
      if (normalized.length < 3) continue;
      if (/^materia \d+$/.test(normalized)) continue;
      const previous = canonical.get(normalized);
      const mentions = share || subject.mentions || 0;
      if (!previous || mentions > previous.mentions) {
        canonical.set(normalized, { name, mentions });
      }
    }
  }
  return [...canonical.values()]
    .sort((a, b) => b.mentions - a.mentions || a.name.localeCompare(b.name, "es"))
    .map(({ name }) => name);
}
