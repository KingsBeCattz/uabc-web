import { describe, expect, it } from "vitest";
import { facultyNamesForProfile, ratingScore } from "./ranking-facets";
import { publicProfessorIndex } from "./public-professors";

describe("ranking facets", () => {
  it("resolves source abbreviations within the selected campus", () => {
    expect(facultyNamesForProfile(["Fcqi"], "Tijuana")).toEqual(["Facultad de Ciencias Químicas e Ingeniería"]);
    expect(facultyNamesForProfile(["Fca"], "Mexicali")).toEqual(["Facultad de Ciencias Administrativas"]);
    expect(facultyNamesForProfile(["Fiad"], "Ensenada")).toEqual(["Facultad de Ingeniería, Arquitectura y Diseño"]);
  });

  it("does not rank one five-star vote above many strong ratings", () => {
    expect(ratingScore([{ rating: 4.7, count: 30 }])).toBeGreaterThan(ratingScore([{ rating: 5, count: 1 }]));
  });

  it("has enough rated faculties and subjects to populate a campus drilldown", () => {
    const profiles = publicProfessorIndex.filter((entry) => entry.campuses.includes("Tijuana") && entry.rating_count > 0);
    const faculties = new Set(profiles.flatMap((entry) => facultyNamesForProfile(entry.departments, "Tijuana")));
    expect(faculties.size).toBeGreaterThanOrEqual(3);
    const profilesInFaculty = profiles.filter((entry) => facultyNamesForProfile(entry.departments, "Tijuana").includes("Facultad de Ciencias Químicas e Ingeniería"));
    expect(new Set(profilesInFaculty.flatMap((entry) => entry.subjects.map((subject) => subject.name))).size).toBeGreaterThanOrEqual(3);
  });
});
