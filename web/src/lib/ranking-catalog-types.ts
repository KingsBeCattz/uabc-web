export type RankingCatalogProfessor = {
  key: string;
  name: string;
  careers: string[];
  courses: string[];
  groups: number;
  locations?: { campus: string; faculty: string; courses: string[] }[];
};

export type RankingCatalogSubject = {
  campus: string;
  faculty: string;
  key: string;
  name: string;
};

export type RankingPublicProfessor = {
  key: string;
  id: string;
  name: string;
  catalog_key: string;
  rating: number;
  rating_10: number;
  rating_count: number;
  campuses: string[];
  departments: string[];
  school_names: string[];
  courses: string[];
  subjects: { name: string; mentions: number }[];
  tags: { name: string; count: number }[];
  average_grade_received: number | null;
  grade_count: number;
  profile_url: string;
};

export type RankingCatalogPayload = {
  professors: RankingCatalogProfessor[];
  subjects: RankingCatalogSubject[];
  publicProfessors: RankingPublicProfessor[];
  canonicalIds: Record<string, string>;
};

export type LandingRankingTeacher = {
  id: string;
  name: string;
  rating_10: number;
  rating_count: number;
};

export type LandingRankingPreview = Record<"Tijuana" | "Mexicali" | "Ensenada", LandingRankingTeacher[]>;

export function canonicalPublicProfessorKeyFromMap(canonicalIds: Record<string, string>, key: string) {
  if (!key.startsWith("misprofesores:")) return key;
  const id = key.slice("misprofesores:".length);
  return `misprofesores:${canonicalIds[id] ?? id}`;
}
