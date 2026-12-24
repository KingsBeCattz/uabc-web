import { publicProfessorIndex } from "./public-professors";
import type { LandingRankingPreview } from "./ranking-catalog-types";

const campuses = ["Tijuana", "Mexicali", "Ensenada"] as const;

function score(rating10: number, count: number) {
  return (rating10 * count + 35) / (count + 5);
}

export function landingRankingPreview(): LandingRankingPreview {
  return Object.fromEntries(campuses.map((campus) => [campus, publicProfessorIndex
    .filter((teacher) => teacher.campuses.includes(campus) && teacher.rating_count > 0)
    .sort((left, right) => score(right.rating_10, right.rating_count) - score(left.rating_10, left.rating_count)
      || right.rating_count - left.rating_count)
    .slice(0, 7)
    .map(({ id, name, rating_10, rating_count }) => ({ id, name, rating_10, rating_count }))])) as LandingRankingPreview;
}
