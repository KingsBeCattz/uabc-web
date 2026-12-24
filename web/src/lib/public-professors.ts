import rawIndex from "@/data/misprofesores-uabc-index.json";
import { inferredCampuses } from "./ranking-facets";
import { cleanTeacherName, preferGivenNameFirst } from "./teacher-names";

function identity(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
}

function isNonTeacherProfile(profile: (typeof rawIndex)[number]) {
  const name = identity(profile.name);
  if (name.includes("elchivo")) return true;
  const departments = identity((profile.departments ?? []).join(" "));
  const subjects = identity((profile.subjects ?? []).map((subject) => subject.name).join(" "));
  if (departments === "rectoria" || subjects.includes("rectordelauabc")) return true;
  return false;
}

function withInferredCampuses(profile: (typeof rawIndex)[number]) {
  const campuses = [...new Set([
    ...profile.campuses,
    ...inferredCampuses([...profile.departments, ...(profile.school_names ?? [])]),
  ])].sort((left, right) => left.localeCompare(right, "es"));
  const name = preferGivenNameFirst(cleanTeacherName(profile.name) || profile.name, profile.catalog_key);
  const catalog_key = cleanTeacherName(profile.catalog_key) || profile.catalog_key;
  return { ...profile, name, catalog_key, campuses };
}

// The source can list the same person several times at one campus. Keep the
// most complete profile; ratings from those records may overlap, so do not sum them.
const enrichedIndex = rawIndex.map(withInferredCampuses).filter((profile) => !isNonTeacherProfile(profile));
const byPersonAndCampus = new Map<string, (typeof rawIndex)[number]>();
for (const profile of enrichedIndex) {
  const key = `${identity(profile.name)}:${[...profile.campuses].sort().join("|")}`;
  const previous = byPersonAndCampus.get(key);
  if (!previous || profile.rating_count > previous.rating_count
    || (profile.rating_count === previous.rating_count && profile.subjects.length > previous.subjects.length)) {
    byPersonAndCampus.set(key, profile);
  }
}

export const publicProfessorIndex = [...byPersonAndCampus.values()];
const canonicalIds = new Map(enrichedIndex.map((profile) => {
  const key = `${identity(profile.name)}:${[...profile.campuses].sort().join("|")}`;
  return [profile.id, byPersonAndCampus.get(key)!.id] as const;
}));

export function canonicalPublicProfessorIds() {
  const ids: Record<string, string> = {};
  for (const [id, canonical] of canonicalIds) {
    if (id !== canonical) ids[id] = canonical;
  }
  return ids;
}

export function canonicalPublicProfessorKey(key: string) {
  if (!key.startsWith("misprofesores:")) return key;
  const id = key.slice("misprofesores:".length);
  return `misprofesores:${canonicalIds.get(id) ?? id}`;
}
