import { describe, expect, it } from "vitest";
import { facultyNamesForProfile, facultyNamesWithSchedule, matchesPdfCourse, pdfCourseKey, pdfCourseName, ratingScore } from "./ranking-facets";
import { publicProfessorIndex } from "./public-professors";
import { professors, rankingSubjects } from "./professors";

describe("ranking facets", () => {
  it("resolves source abbreviations within the selected campus", () => {
    expect(facultyNamesForProfile(["Fcqi"], "Tijuana")).toEqual(["Facultad de Ciencias Químicas e Ingeniería"]);
    expect(facultyNamesForProfile(["Fca"], "Mexicali")).toEqual(["Facultad de Ciencias Administrativas"]);
    expect(facultyNamesForProfile(["Fiad"], "Ensenada")).toEqual(["Facultad de Ingeniería, Arquitectura y Diseño"]);
  });

  it("lists every faculty confirmed by the schedule for one teacher", () => {
    expect(facultyNamesWithSchedule(["Fca"], "Mexicali", [
      { campus: "Mexicali", faculty: "Facultad de Ingeniería" },
      { campus: "Ensenada", faculty: "Facultad de Ciencias" },
    ])).toEqual(["Facultad de Ciencias Administrativas", "Facultad de Ingeniería"]);
  });

  it("does not rank one five-star vote above many strong ratings", () => {
    expect(ratingScore([{ rating: 4.7, count: 30 }])).toBeGreaterThan(ratingScore([{ rating: 5, count: 1 }]));
    expect(ratingScore([{ rating: 4, count: 500 }], 100)).toBeGreaterThan(ratingScore([{ rating: 5, count: 18 }], 100));
  });

  it("has enough rated faculties and subjects to populate a campus drilldown", () => {
    const profiles = publicProfessorIndex.filter((entry) => entry.campuses.includes("Tijuana") && entry.rating_count > 0);
    const faculties = new Set(profiles.flatMap((entry) => facultyNamesForProfile(entry.departments, "Tijuana")));
    expect(faculties.size).toBeGreaterThanOrEqual(3);
    const profilesInFaculty = profiles.filter((entry) => facultyNamesForProfile(entry.departments, "Tijuana").includes("Facultad de Ciencias Químicas e Ingeniería"));
    expect(new Set(profilesInFaculty.flatMap((entry) => entry.subjects.map((subject) => subject.name))).size).toBeGreaterThanOrEqual(3);
  });

  it("uses the PDF title for a course and removes extraction leftovers", () => {
    expect(pdfCourseName("Cálculo Diferencial 0 VACANTE")).toBe("Cálculo Diferencial");
    expect(pdfCourseKey("Cálculo Diferencial 0 VACANTE")).toBe("calculodiferencial");
    expect(matchesPdfCourse("Calculo diferencias", "Cálculo Diferencial")).toBe(true);
    expect(matchesPdfCourse("Cálculo Integral", "Cálculo Diferencial")).toBe(false);
    expect(matchesPdfCourse("Programación II", "Programación I")).toBe(false);
  });

  it("uses PDF subjects and retains the teachers assigned to Cálculo Diferencial", () => {
    const faculty = "Facultad de Ingeniería";
    const subjects = rankingSubjects.filter((item) => item.campus === "Mexicali" && item.faculty === faculty);
    const differential = subjects.find((item) => item.key === "calculodiferencial");
    expect(differential?.name).toBe("Cálculo Diferencial");
    expect(subjects.filter((item) => item.key === "calculodiferencial")).toHaveLength(1);
    const assigned = professors.filter((professor) => professor.locations?.some((location) =>
      location.campus === "Mexicali" && location.faculty === faculty &&
      location.courses.some((course) => pdfCourseKey(course) === differential?.key),
    ));
    expect(assigned.length).toBeGreaterThanOrEqual(15);
  });
});
