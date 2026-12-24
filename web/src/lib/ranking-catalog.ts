import { cleanProfessorCourses } from "./professor-courses";
import { rankingProfessors, rankingSubjects } from "./professors";
import { canonicalPublicProfessorIds, publicProfessorIndex } from "./public-professors";
import type { RankingCatalogPayload, RankingPublicProfessor } from "./ranking-catalog-types";

function publicRankingProfessor(entry: (typeof publicProfessorIndex)[number]): RankingPublicProfessor {
  return {
    key: `misprofesores:${entry.id}`,
    id: entry.id,
    name: entry.name,
    catalog_key: entry.catalog_key,
    rating: entry.rating_10 / 2,
    rating_10: entry.rating_10,
    rating_count: entry.rating_count,
    campuses: entry.campuses,
    departments: entry.departments,
    school_names: entry.school_names ?? [],
    courses: cleanProfessorCourses(entry.subjects),
    subjects: entry.subjects,
    tags: entry.tags,
    average_grade_received: entry.average_grade_received,
    grade_count: entry.grade_count,
    profile_url: entry.profile_url,
  };
}

let payload: RankingCatalogPayload | undefined;
let payloadJson: string | undefined;

export function rankingCatalog(): RankingCatalogPayload {
  payload ??= {
    professors: rankingProfessors,
    subjects: rankingSubjects,
    publicProfessors: publicProfessorIndex.map(publicRankingProfessor),
    canonicalIds: canonicalPublicProfessorIds(),
  };
  return payload;
}

export function rankingCatalogJson() {
  payloadJson ??= JSON.stringify(rankingCatalog());
  return payloadJson;
}

export function knownRankingProfessorKey(id: string) {
  if (rankingProfessors.some((professor) => professor.key === id)) return true;
  return publicProfessorIndex.some((professor) => `misprofesores:${professor.id}` === id);
}
