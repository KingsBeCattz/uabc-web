import { describe, expect, it } from "vitest";
import historical from "@/data/ranking-history.json";
import rawCatalog from "@/data/oferta-2027-1.json";
import { importedPrograms } from "./faculty-catalog";
import { publicProfessorIndex } from "./public-professors";
import { professors, rankingProfessorFor, rankingProfessors, rankingSubjects } from "./professors";
import { facultyNamesForProfile, pdfCourseKey, profileFacultyLabels } from "./ranking-facets";
import { cleanTeacherName, teacherCluster } from "./teacher-names";

const professorByCluster = new Map(rankingProfessors.map((professor) => [teacherCluster(professor.key), professor]));

describe("ranking source coverage", () => {
  it("keeps every named teacher and course from official current and historical schedules", () => {
    const current = [
      ...rawCatalog.ofertas.map((row) => ({
        campus: rawCatalog.carrerasEnsenada.includes(row.carrera) ? "Ensenada" : "Mexicali",
        faculty: rawCatalog.carrerasEnsenada.includes(row.carrera) ? "Facultad de Ciencias" : "Facultad de Ingeniería",
        teacher: cleanTeacherName(row.docente),
        subject: row.materia,
      })),
      ...importedPrograms.flatMap((program) => program.offerings.map((row) => ({
        campus: program.campus, faculty: program.faculty, teacher: row.docente, subject: row.materia,
      }))),
    ];
    const named = [...current, ...historical.map((row) => ({ campus: row.campus, faculty: row.faculty, teacher: cleanTeacherName(row.teacher), subject: row.subject }))]
      .filter((row) => row.teacher.trim() && !/^(POR ASIGNAR|SIN ASIGNAR|PENDIENTE|DOCENTE|VACANTE)$/i.test(row.teacher.trim()));
    const missing = named.filter((row) => !(rankingProfessorFor(row.teacher) ?? professorByCluster.get(teacherCluster(row.teacher)))?.locations?.some((location) =>
      location.campus === row.campus && location.faculty === row.faculty && location.courses.some((course) => pdfCourseKey(course) === pdfCourseKey(row.subject))));
    expect(missing).toEqual([]);
    expect(professors.length).toBeGreaterThan(0);
  });

  it("keeps every imported PDF subject in its campus and faculty", () => {
    const subjectKeys = new Set(rankingSubjects.map((row) => `${row.campus}:${row.faculty}:${row.key}`));
    for (const program of importedPrograms) for (const row of program.offerings) {
      expect(subjectKeys.has(`${program.campus}:${program.faculty}:${pdfCourseKey(row.materia)}`)).toBe(true);
    }
  });

  it("keeps a unique pdfCourseKey per faculty after seeding official curricula", () => {
    const seen = new Map<string, string>();
    for (const subject of rankingSubjects) {
      const id = `${subject.campus}:${subject.faculty}:${subject.key}`;
      expect(seen.has(id)).toBe(false);
      seen.set(id, subject.name);
    }
    const artes = rankingSubjects.filter((subject) => subject.campus === "Tijuana" && subject.faculty === "Facultad de Artes");
    expect(artes.length).toBeGreaterThan(2);
  });

  it("maps verified faculty aliases without assigning ambiguous source labels", () => {
    const ratedMapped = publicProfessorIndex.filter((profile) => profile.rating_count > 0 &&
      profile.campuses.some((campus) => profileFacultyLabels(profile, campus).length));
    expect(ratedMapped.length).toBeGreaterThanOrEqual(1000);
    expect(facultyNamesForProfile(["Uabc Fca"], "Mexicali")).toEqual(["Facultad de Ciencias Administrativas"]);
    expect(facultyNamesForProfile(["Facultad de Ciencas Sociales y Politicas"], "Mexicali")).toEqual(["Facultad de Ciencias Sociales y Políticas"]);
    expect(facultyNamesForProfile(["Fac. Ciencias Quimicas e Ing"], "Tijuana")).toEqual(["Facultad de Ciencias Químicas e Ingeniería"]);
    expect(facultyNamesForProfile(["Fcays y Fiad"], "Ensenada")).toEqual([
      "Facultad de Ciencias Administrativas y Sociales", "Facultad de Ingeniería, Arquitectura y Diseño",
    ]);
    expect(facultyNamesForProfile(["Maestro"], "Mexicali")).toEqual([]);
    // MisProfesores free-text labels prefer official catalog titles and keep plausible unmatched courses.
    expect(publicProfessorIndex.some((profile) => profile.name === "Francisco Ballesteros Gallegos" &&
      profile.subjects.some((subject) => pdfCourseKey(subject.name) === pdfCourseKey("Derecho Constitucional")))).toBe(true);
  });
});
