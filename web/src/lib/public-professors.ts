import rawIndex from "@/data/misprofesores-uabc-index.json";

function identity(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
}

// The source can list the same person several times at one campus. Keep the
// most complete profile; ratings from those records may overlap, so do not sum them.
const byPersonAndCampus = new Map<string, (typeof rawIndex)[number]>();
for (const profile of rawIndex) {
  const key = `${identity(profile.name)}:${[...profile.campuses].sort().join("|")}`;
  const previous = byPersonAndCampus.get(key);
  if (!previous || profile.rating_count > previous.rating_count
    || (profile.rating_count === previous.rating_count && profile.subjects.length > previous.subjects.length)) {
    byPersonAndCampus.set(key, profile);
  }
}

export const publicProfessorIndex = [...byPersonAndCampus.values()];
const canonicalIds = new Map(rawIndex.map((profile) => {
  const key = `${identity(profile.name)}:${[...profile.campuses].sort().join("|")}`;
  return [profile.id, byPersonAndCampus.get(key)!.id] as const;
}));

export function canonicalPublicProfessorKey(key: string) {
  if (!key.startsWith("misprofesores:")) return key;
  const id = key.slice("misprofesores:".length);
  return `misprofesores:${canonicalIds.get(id) ?? id}`;
}
