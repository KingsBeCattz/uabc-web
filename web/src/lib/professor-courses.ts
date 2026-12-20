import { resolveCanonicalSubjectNames } from "./subjects-catalog";

type Subject = { name: string; mentions?: number };

function key(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es-MX").replace(/[^a-z0-9]+/g, " ").trim();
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

const TYPO_KEYS: Record<string, string> = {
  metodoligia: "metodologia",
  progranacion: "programacion",
};

const TYPO_LABELS: Record<string, string> = {
  Metodoligia: "Metodología",
  Progranacion: "Programación",
};

function expandSubjects(subjects: Subject[]) {
  const expanded: Subject[] = [];
  for (const subject of subjects) {
    const raw = subject.name.trim().replace(/\s+/g, " ");
    if (!raw) continue;
    const parts = resolveCanonicalSubjectNames(raw);
    const share = Math.max(1, Math.floor((subject.mentions ?? 0) / Math.max(1, parts.length)));
    for (const name of parts) {
      expanded.push({ name, mentions: share || subject.mentions || 0 });
    }
  }
  return expanded;
}

export function cleanProfessorCourses(subjects: Subject[]) {
  const candidates = expandSubjects(subjects).map(({ name, mentions }) => ({
    name: name.trim().replace(/\s+/g, " "),
    mentions: mentions ?? 0,
  })).filter(({ name }) => {
    const normalized = key(name);
    return normalized.length >= 4
      && !/^(facultad|escuela|universidad|campus|uabc|instituto|todas|todos)(\b|$)/.test(normalized)
      && !/\b(facultad|universidad|campus|uabc)\b/.test(normalized)
      && !/^\d+$/.test(normalized)
      && !/^(p avanzada|pe y prog|pics)$/.test(normalized)
      && !/^materia \d+$/.test(normalized);
  });
  const canonical = new Map<string, { name: string; mentions: number }>();
  for (const candidate of candidates) {
    const normalized = key(candidate.name);
    const corrected = TYPO_KEYS[normalized] ?? normalized;
    const existing = [...canonical.keys()].find((full) => {
      if (full === corrected) return true;
      if (!corrected.includes(" ") && !full.includes(" ") && corrected.length >= 5 && full.startsWith(corrected) && full.length > corrected.length) return true;
      if (!corrected.includes(" ") && !full.includes(" ") && full.length >= 5 && corrected.startsWith(full) && corrected.length > full.length) return true;
      return corrected.length >= 7 && full.length >= 7 && !corrected.includes(" ") && !full.includes(" ") && distance(corrected, full) <= 2;
    });
    const target = existing ?? corrected;
    const previous = canonical.get(target);
    const label = TYPO_LABELS[candidate.name] ?? candidate.name;
    const clearerName = previous && !normalized.includes(" ") && !target.includes(" ") && normalized.length > key(previous.name).length;
    const betterAccent = previous && /[áéíóúñ]/i.test(label) && !/[áéíóúñ]/i.test(previous.name) && corrected === target;
    if (!previous || clearerName || betterAccent || (candidate.mentions > previous.mentions && normalized.length >= key(previous.name).length)) {
      canonical.set(target, { name: label, mentions: candidate.mentions });
    }
  }
  return [...canonical.values()].map(({ name }) => name);
}
