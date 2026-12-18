export const reviewTags = [
  "Barco",
  "Explica con claridad",
  "Brinda apoyo",
  "Asistencia obligatoria",
  "Muchas tareas",
  "Califica duro",
  "Da buena retroalimentación",
  "Exámenes difíciles",
  "Pocos exámenes",
  "Clases largas",
] as const;

export function canonicalReviewTag(value: string) {
  const normalized = value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es-MX").trim();
  if (normalized === "los examenes son dificiles") return "Exámenes difíciles";
  if (normalized === "las clases son largas") return "Clases largas";
  if (normalized === "deja trabajos largos") return "Muchas tareas";
  return value.trim();
}

export function parseReviewTags(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? [...new Set(parsed.filter((tag): tag is string => typeof tag === "string" && reviewTags.includes(tag as typeof reviewTags[number])))].slice(0, 4) : [];
  } catch {
    return [];
  }
}
