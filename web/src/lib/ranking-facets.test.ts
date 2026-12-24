import { describe, expect, it } from "vitest";
import { facultyNamesForProfile, facultyNamesWithSchedule, filterRankingBoards, inferredCampuses, matchesPdfCourse, pdfCourseKey, pdfCourseName, profileFacultyLabels, rankingSubjectLabels, ratingScore } from "./ranking-facets";
import { publicProfessorIndex } from "./public-professors";
import { professors, rankingProfessors, rankingSubjects } from "./professors";
import { matchesTeacherQuery, sameTeacher, teacherCluster, teacherIdentity } from "./teacher-names";
import { importedPrograms } from "./faculty-catalog";
import recentSchedules from "@/data/recent-2027-1.json";
import rankingHistory from "@/data/ranking-history.json";

describe("ranking facets", () => {
  it("resolves source abbreviations within the selected campus", () => {
    expect(facultyNamesForProfile(["Fcqi"], "Tijuana")).toEqual(["Facultad de Ciencias Químicas e Ingeniería"]);
    expect(facultyNamesForProfile(["Fca"], "Mexicali")).toEqual(["Facultad de Ciencias Administrativas"]);
    expect(facultyNamesForProfile(["Fiad"], "Ensenada")).toEqual(["Facultad de Ingeniería, Arquitectura y Diseño"]);
  });

  it("maps Valle de las Palmas health aliases to the Salud faculty in Tijuana", () => {
    const salud = "Facultad de Ciencias de la Salud, Valle de las Palmas";
    expect(facultyNamesForProfile(["Cisalud"], "Tijuana")).toEqual([salud]);
    expect(facultyNamesForProfile(["Facisalud"], "Tijuana")).toEqual([salud]);
    expect(facultyNamesForProfile(["Fasisalud"], "Tijuana")).toEqual([salud]);
    expect(facultyNamesForProfile(["Psicologia Valle"], "Tijuana")).toEqual([salud]);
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

  it("maps career and faculty labels beyond engineering units", () => {
    expect(facultyNamesForProfile(["Ingeniería Industrial"], "Tijuana")).toEqual(["Facultad de Ciencias Químicas e Ingeniería"]);
    expect(facultyNamesForProfile(["Sistemas"], "Mexicali")).toEqual(["Facultad de Ingeniería"]);
    expect(facultyNamesForProfile(["Feyri"], "Tijuana")).toEqual(["Facultad de Economía y Relaciones Internacionales"]);
    expect(facultyNamesForProfile(["Artes"], "Ensenada")).toEqual(["Facultad de Artes"]);
    expect(facultyNamesForProfile(["Uabc tijuana FTYM"], "Tijuana")).toEqual(["Facultad de Turismo y Mercadotecnia"]);
    expect(facultyNamesForProfile(["FACULTAD DE ARTES UABC TIJUANA"], "Tijuana")).toEqual(["Facultad de Artes"]);
    expect(facultyNamesForProfile(["uabc deportes"], "Mexicali")).toEqual(["Facultad de Deportes"]);
    expect(facultyNamesForProfile(["uabc facultad odontologia"], "Mexicali")).toEqual(["Facultad de Odontología"]);
    expect(facultyNamesForProfile(["Tecate"], "Tijuana")).toEqual(["Facultad de Ciencias de la Ingeniería, Administrativas y Sociales, Tecate"]);
    expect(facultyNamesForProfile(["CITEC Valle de las Palmas"], "Tijuana")).toEqual(["Facultad de Ciencias de la Ingeniería y Tecnología, Valle de las Palmas"]);
    expect(facultyNamesForProfile(["Negocios Internacionales"], "Tijuana")).toEqual(["Facultad de Economía y Relaciones Internacionales"]);
    expect(facultyNamesForProfile(["Ciudad Morelos"], "Mexicali")).toEqual(["Unidad Universitaria Ciudad Morelos"]);
    expect(facultyNamesForProfile(["San Felipe"], "Mexicali")).toEqual(["Unidad Universitaria San Felipe"]);
    expect(facultyNamesForProfile(["Ciencias Adminsitrativas"], "Mexicali")).toEqual(["Facultad de Ciencias Administrativas"]);
    expect(facultyNamesForProfile(["Direccion Fcqi"], "Tijuana")).toEqual(["Facultad de Ciencias Químicas e Ingeniería"]);
    expect(facultyNamesForProfile(["Ciencis Quimicas"], "Tijuana")).toEqual(["Facultad de Ciencias Químicas e Ingeniería"]);
    expect(facultyNamesForProfile(["Ingenieroa Quimica"], "Tijuana")).toEqual(["Facultad de Ciencias Químicas e Ingeniería"]);
    expect(facultyNamesForProfile(["Bufete Juridico"], "Tijuana")).toEqual(["Facultad de Derecho"]);
    expect(facultyNamesForProfile(["Maestria en Contaduria"], "Tijuana")).toEqual(["Facultad de Contaduría y Administración"]);
    expect(facultyNamesForProfile(["Diseño", "Uabc Valle de las palmas"], "Tijuana")).toEqual([
      "Facultad de Ciencias de la Ingeniería y Tecnología, Valle de las Palmas",
    ]);
    expect(facultyNamesForProfile(["Ing Electrica", "Uabc Valle de las palmas"], "Tijuana")).toEqual([
      "Facultad de Ciencias de la Ingeniería y Tecnología, Valle de las Palmas",
    ]);
    expect(facultyNamesForProfile(["Feyri-Uabc"], "Tijuana")).toEqual(["Facultad de Economía y Relaciones Internacionales"]);
    expect(facultyNamesForProfile(["Deporte"], "Mexicali")).toEqual(["Facultad de Deportes"]);
    expect(facultyNamesForProfile(["Facultad de Infenieria"], "Mexicali")).toEqual(["Facultad de Ingeniería"]);
    expect(facultyNamesForProfile(["Ciencias Administativas"], "Mexicali")).toEqual(["Facultad de Ciencias Administrativas"]);
    expect(facultyNamesForProfile(["Dereccho"], "Mexicali")).toEqual(["Facultad de Derecho"]);
    expect(facultyNamesForProfile(["Ciencias de la Salud"], "Mexicali")).toEqual(["Facultad de Medicina y Nutrición"]);
    expect(facultyNamesForProfile(["Cisa / Anatomía"], "Mexicali")).toEqual(["Facultad de Medicina y Nutrición"]);
    expect(facultyNamesForProfile(["Medicina Cisalud"], "Mexicali")).toEqual([]);
    expect(facultyNamesForProfile(["Investigaciones Oceanográficas"], "Ensenada")).toEqual(["Facultad de Ciencias Marinas"]);
    expect(facultyNamesForProfile(["Dercho0"], "Ensenada")).toEqual(["Facultad de Ciencias Administrativas y Sociales"]);
    expect(facultyNamesForProfile(["Ingnieria"], "Ensenada")).toEqual(["Facultad de Ingeniería, Arquitectura y Diseño"]);
    expect(facultyNamesForProfile(["Fca/Derecho"], "Mexicali")).toEqual([
      "Facultad de Ciencias Administrativas",
      "Facultad de Derecho",
    ]);
    expect(facultyNamesForProfile(["Ing Electronica"], "Ensenada")).toEqual(["Facultad de Ingeniería, Arquitectura y Diseño"]);
    expect(facultyNamesForProfile(["Nanotecnología"], "Ensenada")).toEqual(["Facultad de Ingeniería, Arquitectura y Diseño"]);
    expect(facultyNamesForProfile(["FAC SOCIALES Y POLÍTICAS"], "Mexicali")).toEqual(["Facultad de Ciencias Sociales y Políticas"]);
    expect(facultyNamesForProfile(["Endocrinologia"], "Mexicali")).toEqual(["Facultad de Medicina y Nutrición"]);
    expect(facultyNamesForProfile(["Derecjo"], "Tijuana")).toEqual(["Facultad de Derecho"]);
    expect(facultyNamesForProfile(["Ramirez"], "Tijuana", ["Facultad de contaduría y administración"])).toEqual([
      "Facultad de Contaduría y Administración",
    ]);
    expect(facultyNamesForProfile(["UABC (Ensenada)"], "Ensenada", ["Programación estructurada", "Arquitectura de pcs"])).toEqual([
      "Facultad de Ingeniería, Arquitectura y Diseño",
    ]);
  });

  it("has enough rated faculties and subjects to populate a campus drilldown", () => {
    const profiles = publicProfessorIndex.filter((entry) => entry.campuses.includes("Tijuana") && entry.rating_count > 0);
    const faculties = new Set(profiles.flatMap((entry) => profileFacultyLabels(entry, "Tijuana")));
    expect(faculties.size).toBeGreaterThanOrEqual(8);
    const profilesInFaculty = profiles.filter((entry) => profileFacultyLabels(entry, "Tijuana").includes("Facultad de Ciencias Químicas e Ingeniería"));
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

  it("keeps official PDF titles and adds subjects from historical profiles where no current schedule exists", () => {
    const official = [{ key: "calculodiferencial", name: "Cálculo Diferencial" }];
    expect(rankingSubjectLabels(official, ["Calculo diferencial", "Mercadotecnia", "Mercadotecniaa"], official)).toEqual([
      official[0], { key: "mercadotecnia", name: "Mercadotecnia" },
    ]);
    const fcaProfiles = publicProfessorIndex.filter((profile) =>
      profile.campuses.includes("Mexicali") && profileFacultyLabels(profile, "Mexicali").includes("Facultad de Ciencias Administrativas"),
    );
    const fcaCurrent = rankingSubjects.filter((subject) => subject.campus === "Mexicali" && subject.faculty === "Facultad de Ciencias Administrativas");
    expect(fcaCurrent.length).toBeGreaterThan(100);
    expect(fcaProfiles.filter((profile) => profile.rating_count > 0).length).toBeGreaterThan(100);
    expect(rankingSubjectLabels(fcaCurrent, fcaProfiles.flatMap((profile) => profile.subjects.map((subject) => subject.name)), rankingSubjects).length).toBeGreaterThan(100);
  });

  it("imports newly published 2027-1 schedules and keeps older teachers in the ranking only", () => {
    const fcqi = importedPrograms.find((program) => program.campus === "Tijuana" && program.name === "Ingeniería Industrial" && program.faculty.includes("Químicas"));
    expect(fcqi?.offerings.length).toBeGreaterThan(100);
    expect(importedPrograms.some((program) => program.campus === "Mexicali" && program.name === "Licenciatura en Cirujano Dentista")).toBe(true);
    const deportes = importedPrograms.find((program) => program.campus === "Mexicali" && program.faculty === "Facultad de Deportes");
    expect(deportes?.offerings.length).toBeGreaterThan(200);
    expect(recentSchedules.every((program) => program.rows.every((row) => row.materia.length > 0 && !row.materia.includes("�")))).toBe(true);
    expect(rankingHistory.every((row) => row.period.startsWith("2025-") || row.period.startsWith("2026-"))).toBe(true);
    expect(rankingProfessors.length).toBeGreaterThan(professors.length);
    expect(rankingProfessors.some((professor) => professor.key === "BELTRAN PRADO PAOLA XIMENA" && professor.locations?.some((location) => location.campus === "Ensenada"))).toBe(true);
  });

  it("lists reported communication teachers and matches first-last searches", () => {
    const faculty = "Facultad de Humanidades y Ciencias Sociales";
    for (const name of [
      "GARCIA LOPEZ EDGAR JOSUE",
      "REYNA GARCIA CARLOS",
      "IBANEZ BADILLO JULIETA J",
      "BAXIN MELGOZA CONCEPCION",
      "RUIZ RIOS ANGEL CLISERIO",
      "BEDOLLA HUERTA BRENDA BEATRIZ",
    ]) {
      const professor = rankingProfessors.find((entry) => teacherIdentity(entry.key) === teacherIdentity(name));
      expect(professor?.locations?.some((location) => location.campus === "Tijuana" && location.faculty === faculty)).toBe(true);
    }
    expect(rankingSubjects.some((subject) => subject.campus === "Tijuana" && subject.faculty === faculty && subject.key === pdfCourseKey("Periodismo"))).toBe(true);
    expect(sameTeacher("GARCIA LOPEZ EDGAR JOSUE", "Edgar Josue Garcia Lopez")).toBe(true);
    expect(sameTeacher("Murillo Belem", "Belem Murillo")).toBe(true);
    expect(sameTeacher("GARCIA LOPEZ EDGAR JOSUE", "Carlos Garcia Lopez")).toBe(false);
    expect(matchesTeacherQuery("GARCIA LOPEZ EDGAR JOSUE", ["Intervención comunicativa en el espacio público"], "edgar garcia")).toBe(true);
    expect(matchesTeacherQuery("IBANEZ BADILLO JULIETA J", ["Implementación y evaluación de proyectos de comunicación"], "julieta ibanez")).toBe(true);
    expect(matchesTeacherQuery("BEDOLLA HUERTA BRENDA BEATRIZ", ["Radio digital y podcast"], "bedolla radio")).toBe(true);
  });

  it("keeps public catalog teachers in the ranking without a 2027-1 timetable", () => {
    const roa = rankingProfessors.find((professor) => teacherCluster(professor.key) === teacherCluster("Raquel Olivia Roa Rivera"));
    expect(roa?.name).toBe("Raquel Olivia Roa Rivera");
    expect(roa?.locations?.some((location) => location.campus === "Mexicali" && location.faculty === "Facultad de Ciencias Administrativas")).toBe(true);
    expect(rankingProfessors.length).toBeGreaterThan(professors.length + 500);
  });

  it("lists official curriculum subjects for Facultad de Artes even without a 2027-1 timetable", () => {
    const artsTijuana = rankingSubjects.filter((subject) => subject.campus === "Tijuana" && subject.faculty === "Facultad de Artes");
    expect(artsTijuana.length).toBeGreaterThan(40);
    expect(artsTijuana.some((subject) => subject.key === pdfCourseKey("Fundamentos del Dibujo"))).toBe(true);
    expect(artsTijuana.some((subject) => subject.key === pdfCourseKey("Práctica Escénica"))).toBe(true);
    expect(artsTijuana.some((subject) => subject.key === pdfCourseKey("Historia del Arte Latinoamericano") || subject.key === pdfCourseKey("Arte Latinoamericano"))).toBe(true);
    expect(new Set(artsTijuana.map((subject) => subject.key)).size).toBe(artsTijuana.length);
    expect(artsTijuana.every((subject) => subject.name.length < 8 || subject.name !== subject.name.toLocaleUpperCase("es-MX"))).toBe(true);
    const artsMexicali = rankingSubjects.filter((subject) => subject.campus === "Mexicali" && subject.faculty === "Facultad de Artes");
    expect(artsMexicali.length).toBeGreaterThan(40);
    expect(artsMexicali.some((subject) => subject.key === pdfCourseKey("Fundamentos de Dibujo") || subject.key === pdfCourseKey("Fundamentos del Dibujo"))).toBe(true);
    const idiomas = rankingSubjects.filter((subject) => subject.campus === "Tijuana" && subject.faculty === "Facultad de Idiomas");
    expect(idiomas.length).toBeGreaterThan(20);
  });

  it("filters campus boards live by the professor search query", () => {
    const boards = [
      {
        key: "Tijuana",
        title: "Tijuana",
        entries: [
          { professor: { name: "Julian Aguilar Duque", courses: ["Estadística"] } },
          { professor: { name: "Ana Perez", courses: ["Cálculo"] } },
        ],
      },
      {
        key: "Mexicali",
        title: "Mexicali",
        entries: [{ professor: { name: "Juliana Lopez", courses: ["Lingüística"] } }],
      },
      {
        key: "Ensenada",
        title: "Ensenada",
        entries: [{ professor: { name: "Carlos Garcia", courses: ["Derecho"] } }],
      },
    ];
    const filtered = filterRankingBoards(boards, "julian");
    expect(filtered.map((board) => board.key)).toEqual(["Tijuana", "Mexicali"]);
    expect(filtered[0]?.entries.map((entry) => entry.professor.name)).toEqual(["Julian Aguilar Duque"]);
    expect(filterRankingBoards(boards, "").length).toBe(3);
  });

  it("does not list the same teacher twice and title-cases names and courses", () => {
    expect(new Set(rankingProfessors.map((professor) => teacherCluster(professor.key))).size).toBe(rankingProfessors.length);
    expect(rankingProfessors.every((professor) => professor.name !== professor.name.toLocaleUpperCase("es-MX"))).toBe(true);
    const duplicateCourses = rankingProfessors.find((professor) => {
      const keys = professor.courses.map((course) => pdfCourseKey(course));
      return new Set(keys).size !== keys.length;
    });
    expect(duplicateCourses).toBeUndefined();
    expect(rankingProfessors.every((professor) => professor.courses.every((course) => course.length < 8 || course !== course.toLocaleUpperCase("es-MX")))).toBe(true);
  });

  it("places scraped MisProfesores teachers on the faculty that their school or department names", () => {
    const publicOn = (campus: string, faculty: string) => publicProfessorIndex.filter((profile) =>
      profile.campuses.includes(campus) && profileFacultyLabels(profile, campus).includes(faculty));
    const unique = (campus: string, faculty: string) => new Set(publicOn(campus, faculty).map((profile) => teacherCluster(profile.catalog_key) || teacherCluster(profile.name))).size;
    // Dedicated Artes Tijuana school page only lists two teachers.
    expect(unique("Tijuana", "Facultad de Artes")).toBeGreaterThanOrEqual(2);
    expect(publicOn("Tijuana", "Facultad de Artes").every((profile) =>
      (profile.school_names ?? []).some((name) => /artes/i.test(name)) || profile.departments.some((name) => /arte/i.test(name)))).toBe(true);
    expect(unique("Tijuana", "Facultad de Idiomas")).toBeGreaterThanOrEqual(3);
    expect(unique("Tijuana", "Facultad de Turismo y Mercadotecnia")).toBeGreaterThanOrEqual(3);
    expect(unique("Tijuana", "Facultad de Ciencias Químicas e Ingeniería")).toBeGreaterThan(30);
    expect(unique("Mexicali", "Facultad de Deportes")).toBeGreaterThan(10);
    expect(unique("Mexicali", "Facultad de Odontología")).toBeGreaterThan(5);
    expect(unique("Mexicali", "Facultad de Idiomas")).toBeGreaterThan(5);
    const deportes = rankingProfessors.filter((professor) => professor.locations?.some((location) => location.campus === "Mexicali" && location.faculty === "Facultad de Deportes"));
    expect(new Set(deportes.map((professor) => teacherCluster(professor.key))).size).toBe(deportes.length);
    expect(deportes.length).toBeGreaterThan(10);
    expect(unique("Tijuana", "Facultad de Economía y Relaciones Internacionales")).toBeGreaterThanOrEqual(5);
    expect(unique("Tijuana", "Facultad de Humanidades y Ciencias Sociales")).toBeGreaterThanOrEqual(8);
    expect(unique("Mexicali", "Facultad de Medicina y Nutrición")).toBeGreaterThan(5);
    expect(publicOn("Ensenada", "Facultad de Ingeniería, Arquitectura y Diseño").some((profile) =>
      teacherCluster(profile.name) === teacherCluster("Ricardo Cuesta"))).toBe(true);
    expect(publicOn("Ensenada", "Facultad de Ingeniería, Arquitectura y Diseño").some((profile) =>
      teacherCluster(profile.name) === teacherCluster("Pedro Nunez Yepiz"))).toBe(true);
    expect(publicOn("Mexicali", "Facultad de Ciencias Sociales y Políticas").some((profile) =>
      teacherCluster(profile.name) === teacherCluster("Lyneth Melissa Robles Moreno"))).toBe(true);
    expect(publicOn("Mexicali", "Facultad de Medicina y Nutrición").some((profile) =>
      teacherCluster(profile.name) === teacherCluster("Francisco Lopez Maldonado"))).toBe(true);
    expect(publicOn("Tijuana", "Facultad de Contaduría y Administración").some((profile) =>
      teacherCluster(profile.name) === teacherCluster("Margarita Ramirez"))).toBe(true);
    expect(publicProfessorIndex.some((profile) => profile.name === "Jorge Humberto Vargas Ramirez" && profile.campuses.includes("Mexicali"))).toBe(true);
    expect(publicProfessorIndex.some((profile) => /cisalud/i.test([...profile.departments, ...(profile.school_names ?? [])].join(" ")) && profile.campuses.includes("Tijuana"))).toBe(true);
  });

  it("infers campus from department toponyms and unique faculty codes", () => {
    expect(inferredCampuses(["Facultad de Derecho Mexicali"])).toEqual(["Mexicali"]);
    expect(inferredCampuses(["Cisalud"])).toEqual(["Tijuana"]);
    expect(inferredCampuses(["Feyri-Uabc"])).toEqual(["Tijuana"]);
    expect(inferredCampuses(["UABC (Campus Ensenada) - FIAD"])).toEqual(["Ensenada"]);
    expect(inferredCampuses(["Facultad de Humanidades y Ciencias Sociales"])).toEqual(["Tijuana"]);
    expect(inferredCampuses(["Facultad de Ciencias Humanas"])).toEqual(["Mexicali"]);
    expect(inferredCampuses(["Facultad de Ciencias Administrativas y Sociales"])).toEqual(["Ensenada"]);
    expect(inferredCampuses(["Nanotecnología"])).toEqual(["Ensenada"]);
  });

  it("keeps FIAD and FCITEC teachers published in the 2027-1 grids", () => {
    const herrera = rankingProfessors.find((professor) => teacherCluster(professor.key) === teacherCluster("DRA CLAUDIA SOLEDAD HERRERA OLIVA"));
    expect(herrera?.locations?.some((location) => location.campus === "Ensenada" && location.faculty === "Facultad de Ingeniería, Arquitectura y Diseño")).toBe(true);
    expect(importedPrograms.some((program) => program.name === "Ingeniería Civil" && program.offerings.some((row) =>
      row.grupoPagina === "231" && row.clave === "33537" && teacherCluster(row.docente) === teacherCluster("DRA CLAUDIA SOLEDAD HERRERA OLIVA")))).toBe(true);
    const tamayo = rankingProfessors.find((professor) => teacherCluster(professor.key) === teacherCluster("Monserrat Tamayo Parra"));
    expect(tamayo?.locations?.some((location) => location.campus === "Tijuana" && location.faculty.includes("Valle de las Palmas"))).toBe(true);
    expect(importedPrograms.some((program) => program.name === "Diseño Gráfico" && program.offerings.some((row) =>
      row.grupoPagina === "231" && /tipograf/i.test(row.materia) && teacherCluster(row.docente) === teacherCluster("Monserrat Tamayo Parra")))).toBe(true);
  });

  it("drops joke and non-teaching scrape profiles from the ranking", () => {
    expect(rankingProfessors.some((professor) => /chivo/i.test(professor.name))).toBe(false);
    expect(publicProfessorIndex.some((profile) => /chivo/i.test(profile.name))).toBe(false);
    expect(publicProfessorIndex.some((profile) => /palafox/i.test(profile.name) && profile.departments.some((department) => /rectoria/i.test(department)))).toBe(false);
  });

  it("does not list leftover control numbers or school names as people", () => {
    const humanas = rankingProfessors.filter((professor) => professor.locations?.some((location) =>
      location.campus === "Mexicali" && location.faculty === "Facultad de Ciencias Humanas"));
    expect(humanas.some((professor) => /^\d/.test(professor.name) || /\d{4,6}/.test(professor.name))).toBe(false);
    expect(humanas.some((professor) => /actualidad/i.test(professor.name))).toBe(false);
    expect(rankingProfessors.some((professor) => /uabc fac\.?\s*enfermer/i.test(professor.name))).toBe(false);
    expect(humanas.some((professor) => teacherCluster(professor.key) === teacherCluster("Valenzuela Robles Miguel Esteban"))).toBe(true);
    expect(humanas.some((professor) => teacherCluster(professor.key) === teacherCluster("Gamboa Hernandez Jocelyn"))).toBe(true);
  });

  it("maps a Tijuana dentistry profile from the full-name UABC school pages", () => {
    const publicOn = (campus: string, faculty: string) => publicProfessorIndex.filter((profile) =>
      profile.campuses.includes(campus) && profileFacultyLabels(profile, campus).includes(faculty));
    expect(publicOn("Tijuana", "Facultad de Odontología").some((profile) =>
      teacherCluster(profile.name) === teacherCluster("Marco Antonio Avendaño"))).toBe(true);
  });

  it("leaves faculties empty when MisProfesores has no people there", () => {
    const publicOn = (campus: string, faculty: string) => publicProfessorIndex.filter((profile) =>
      profile.campuses.includes(campus) && profileFacultyLabels(profile, campus).includes(faculty));
    // Dedicated Deportes page is Mexicali-only: https://www.misprofesores.com/escuelas/uabc-deportes_3935
    expect(publicOn("Tijuana", "Facultad de Deportes")).toEqual([]);
    expect(publicOn("Tijuana", "Facultad de Ciencias de la Ingeniería, Administrativas y Sociales, Tecate")).toEqual([]);
    expect(publicOn("Mexicali", "Facultad de Artes")).toEqual([]);
    expect(publicOn("Mexicali", "Unidad Universitaria Ciudad Morelos")).toEqual([]);
    expect(publicOn("Mexicali", "Unidad Universitaria San Felipe")).toEqual([]);
    expect(publicOn("Ensenada", "Facultad de Ingeniería y Negocios, San Quintín")).toEqual([]);
  });
});
