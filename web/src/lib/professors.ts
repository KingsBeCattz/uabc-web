import { careerName } from "./career-names";
export { careerName };
import rawCatalog from "@/data/oferta-2027-1.json";
import historicalCatalog from "@/data/ranking-history.json";
import reportedCatalog from "@/data/reported-professors.json";
import { type Offering } from "@/lib/scheduler";
import { importedPrograms } from "@/lib/faculty-catalog";
import { cleanTeacherName, preferGivenNameFirst, properName, sameTeacher, teacherCluster, teacherIdentity, teacherTokens } from "@/lib/teacher-names";
import { canonicalPublicProfessorKey, publicProfessorIndex } from "@/lib/public-professors";
import { officialCourseTitle, rankingCourseTitles } from "@/lib/professor-courses";
import { profileFacultyLabels, pdfCourseKey, pdfCourseName } from "@/lib/ranking-facets";
import { academicOptions } from "@/lib/academic-offer";
import { curriculumTitlesForOption } from "@/lib/curriculum";

export type Professor = {
  key: string;
  name: string;
  careers: string[];
  courses: string[];
  groups: number;
  locations?: { campus: string; faculty: string; courses: string[] }[];
};

export type RankingSubject = { campus: string; faculty: string; key: string; name: string };

const grouped = new Map<string, { key: string; careers: Set<string>; courses: Set<string>; groups: Set<string>; locationCourses: Map<string, Set<string>> }>();
const sourcedOfferings = [
  ...(rawCatalog.ofertas as Offering[]).map((offering) => ({ offering, campus: rawCatalog.carrerasEnsenada.includes(offering.carrera) ? "Ensenada" : "Mexicali", faculty: rawCatalog.carrerasEnsenada.includes(offering.carrera) ? "Facultad de Ciencias" : "Facultad de Ingeniería", career: careerName(offering.carrera) })),
  ...importedPrograms.flatMap((program) => program.offerings.map((offering) => ({ offering, campus: program.campus, faculty: program.faculty, career: program.name }))),
];
const pdfSubjects = new Map<string, RankingSubject>();
for (const { offering, campus, faculty } of sourcedOfferings) {
  const name = pdfCourseName(offering.materia);
  const key = pdfCourseKey(name);
  if (!key) continue;
  const id = `${campus}:${faculty}:${key}`;
  const previous = pdfSubjects.get(id);
  const labelScore = (label: string) => Number(/[áéíóúñ]/i.test(label)) * 2 + Number(/[a-z]/.test(label) && /[A-Z]/.test(label));
  if (!previous || labelScore(name) > labelScore(previous.name)) pdfSubjects.set(id, { campus, faculty, key, name });
}
for (const row of [...historicalCatalog, ...reportedCatalog]) {
  const name = pdfCourseName(row.subject);
  const key = pdfCourseKey(name);
  if (!key) continue;
  const id = `${row.campus}:${row.faculty}:${key}`;
  if (!pdfSubjects.has(id)) pdfSubjects.set(id, { campus: row.campus, faculty: row.faculty, key, name });
}

for (const { offering, campus, faculty, career } of sourcedOfferings) {
  const key = cleanTeacherName(offering.docente);
  if (!key) continue;
  const identity = teacherIdentity(key);
  const entry = grouped.get(identity) ?? { key, careers: new Set(), courses: new Set(), groups: new Set(), locationCourses: new Map() };
  if (/[áéíóúñ]/i.test(key) && !/[áéíóúñ]/i.test(entry.key)) entry.key = key;
  entry.careers.add(career);
  entry.courses.add(pdfCourseName(offering.materia));
  entry.groups.add(`${offering.carrera}:${offering.plan}:${offering.grupoPagina}:${offering.clave}`);
  const location = JSON.stringify({ campus, faculty });
  const locationCourses = entry.locationCourses.get(location) ?? new Set<string>();
  locationCourses.add(pdfCourseName(offering.materia));
  entry.locationCourses.set(location, locationCourses);
  grouped.set(identity, entry);
}

export const professors: Professor[] = [...grouped.values()].map((data) => ({
  key: data.key,
  name: preferGivenNameFirst(data.key),
  careers: [...data.careers].sort((a, b) => a.localeCompare(b, "es")),
  courses: [...data.courses].sort((a, b) => a.localeCompare(b, "es")),
  groups: data.groups.size,
  locations: [...data.locationCourses].map(([location, courses]) => ({
    ...(JSON.parse(location) as { campus: string; faculty: string }),
    courses: [...courses].sort((a, b) => a.localeCompare(b, "es")),
  })),
})).sort((a, b) => a.name.localeCompare(b.name, "es"));

function courseLabelScore(name: string) {
  return Number(/[áéíóúüñ]/i.test(name)) * 3 + Number(/[a-z]/.test(name) && /[A-ZÁÉÍÓÚÑ]/.test(name)) * 2 + Number(name !== name.toLocaleUpperCase("es-MX"));
}

function pickDisplayName(current: string, candidate: string) {
  if (!candidate.trim()) return current;
  const score = (name: string) => courseLabelScore(name) * 10 + name.length / 50;
  return score(candidate) >= score(current) ? candidate : current;
}

function uniqueLabeled(names: string[]) {
  const best = new Map<string, string>();
  for (const name of names) {
    const key = pdfCourseKey(name);
    if (!key) continue;
    const previous = best.get(key);
    if (!previous || courseLabelScore(name) > courseLabelScore(previous)) best.set(key, name);
  }
  return [...best.values()].sort((a, b) => a.localeCompare(b, "es"));
}

function rememberSubject(campus: string, faculty: string, name: string) {
  const labeled = officialCourseTitle(name) || name;
  const key = pdfCourseKey(labeled);
  if (!key) return;
  const id = `${campus}:${faculty}:${key}`;
  const previous = pdfSubjects.get(id);
  if (!previous || courseLabelScore(labeled) > courseLabelScore(previous.name)) pdfSubjects.set(id, { campus, faculty, key, name: labeled });
}

function attachRankingCourse(professor: Professor, campus: string, faculty: string, subject: string, strict = false) {
  const titles = strict ? [officialCourseTitle(subject)].filter(Boolean) : rankingCourseTitles(subject);
  for (const name of titles) {
    const key = pdfCourseKey(name);
    if (!key) continue;
    if (!professor.courses.some((course) => pdfCourseKey(course) === key)) professor.courses.push(name);
    else {
      professor.courses = professor.courses.map((course) => pdfCourseKey(course) === key && courseLabelScore(name) > courseLabelScore(course) ? name : course);
    }
    const location = professor.locations?.find((item) => item.campus === campus && item.faculty === faculty);
    if (location) {
      if (!location.courses.some((course) => pdfCourseKey(course) === key)) location.courses.push(name);
      else {
        location.courses = location.courses.map((course) => pdfCourseKey(course) === key && courseLabelScore(name) > courseLabelScore(course) ? name : course);
      }
    } else {
      professor.locations = [...(professor.locations ?? []), { campus, faculty, courses: [name] }];
    }
    rememberSubject(campus, faculty, name);
  }
}

function polishProfessor(professor: Professor): Professor {
  return {
    ...professor,
    name: preferGivenNameFirst(professor.name, professor.key),
    courses: uniqueLabeled(professor.courses.map((course) => officialCourseTitle(course) || course)),
    locations: (professor.locations ?? []).map((location) => ({
      ...location,
      courses: uniqueLabeled(location.courses.map((course) => officialCourseTitle(course) || course)),
    })),
  };
}

// Historical, reported, and public catalog rows stay in the ranking even without a 2027-1 timetable.
const rankingByCluster = new Map<string, Professor>();
const clustersByToken = new Map<string, Set<string>>();
function cloneProfessor(professor: Professor): Professor {
  return { ...professor, courses: [...professor.courses], locations: professor.locations?.map((location) => ({ ...location, courses: [...location.courses] })) ?? [] };
}
function rememberCluster(label: string, professor: Professor) {
  const cluster = teacherCluster(label);
  rankingByCluster.set(cluster, professor);
  for (const token of new Set(teacherTokens(label))) {
    const set = clustersByToken.get(token) ?? new Set();
    set.add(cluster);
    clustersByToken.set(token, set);
  }
  return cluster;
}
function findRankingCluster(labels: string[]) {
  for (const label of labels) {
    if (!label) continue;
    const exact = teacherCluster(label);
    if (rankingByCluster.has(exact)) return exact;
  }
  for (const label of labels) {
    if (!label) continue;
    const tokens = [...new Set(teacherTokens(label))];
    if (tokens.length < 3) continue;
    const counts = new Map<string, number>();
    for (const token of tokens) {
      for (const cluster of clustersByToken.get(token) ?? []) counts.set(cluster, (counts.get(cluster) ?? 0) + 1);
    }
    for (const [cluster, count] of counts) {
      if (count < 3) continue;
      const professor = rankingByCluster.get(cluster);
      if (professor && (sameTeacher(label, professor.key) || sameTeacher(label, professor.name))) return cluster;
    }
  }
}
function aliasClusters(labels: string[], professor: Professor) {
  for (const label of labels) if (label) rememberCluster(label, professor);
}
function mergeProfessor(existing: Professor, incoming: Professor) {
  existing.groups += incoming.groups;
  existing.name = pickDisplayName(existing.name, incoming.name);
  if (incoming.key.length > existing.key.length) existing.key = incoming.key;
  for (const career of incoming.careers) if (!existing.careers.includes(career)) existing.careers.push(career);
  for (const location of incoming.locations ?? []) {
    for (const course of location.courses) attachRankingCourse(existing, location.campus, location.faculty, course, true);
  }
}
for (const professor of professors) {
  const compatible = findRankingCluster([professor.key, professor.name]);
  if (!compatible) {
    rememberCluster(professor.key, cloneProfessor(professor));
    continue;
  }
  const existing = rankingByCluster.get(compatible)!;
  aliasClusters([professor.key, professor.name], existing);
  mergeProfessor(existing, professor);
}
function rankingEntry(labels: string[], fallbackKey: string) {
  const found = findRankingCluster(labels);
  if (found) {
    const professor = rankingByCluster.get(found)!;
    aliasClusters(labels, professor);
    return { cluster: found, professor };
  }
  const professor = {
    key: fallbackKey, name: properName(fallbackKey), careers: [], courses: [], groups: 0, locations: [],
  };
  const cluster = rememberCluster(fallbackKey, professor);
  aliasClusters(labels, professor);
  return { cluster, professor };
}
for (const row of [...historicalCatalog, ...reportedCatalog]) {
  const teacher = cleanTeacherName(row.teacher);
  if (!teacher) continue;
  const { professor } = rankingEntry([teacher], teacher);
  attachRankingCourse(professor, row.campus, row.faculty, row.subject, true);
}
for (const profile of publicProfessorIndex) {
  const name = cleanTeacherName(profile.name);
  const catalogKey = cleanTeacherName(profile.catalog_key);
  if (!name && !catalogKey) continue;
  const labels = [catalogKey, name].filter(Boolean);
  const { professor } = rankingEntry(labels, catalogKey || name);
  professor.name = pickDisplayName(professor.name, name || properName(catalogKey));
  const subjects = profile.subjects.map((subject) => subject.name).filter(Boolean);
  for (const campus of profile.campuses) {
    const faculties = profileFacultyLabels(profile, campus);
    for (const faculty of faculties) {
      if (subjects.length) for (const subject of subjects) attachRankingCourse(professor, campus, faculty, subject);
      if (!professor.locations?.some((item) => item.campus === campus && item.faculty === faculty)) {
        professor.locations = [...(professor.locations ?? []), { campus, faculty, courses: [] }];
      }
    }
  }
}
for (const option of academicOptions) {
  for (const title of curriculumTitlesForOption(option)) {
    rememberSubject(option.campus, option.faculty, officialCourseTitle(title) || title);
  }
}
export const rankingSubjects = [...pdfSubjects.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
const rankingOriginals = [...new Set(rankingByCluster.values())];
const polishedOf = new Map(rankingOriginals.map((professor) => [professor, polishProfessor(professor)] as const));
export const rankingProfessors: Professor[] = [...polishedOf.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
const polishedByCluster = new Map([...rankingByCluster].map(([cluster, original]) => [cluster, polishedOf.get(original)!]));
export function rankingProfessorFor(label: string) {
  return polishedByCluster.get(teacherCluster(label));
}

export const professorKeys = new Set(rankingProfessors.map((professor) => professor.key));
const canonicalKeys = new Map([...rankingByCluster].map(([cluster, professor]) => [cluster, professor.key]));
export function canonicalProfessorKey(key: string) {
  if (key.startsWith("misprofesores:")) return canonicalPublicProfessorKey(key);
  return canonicalKeys.get(teacherCluster(key)) ?? rankingProfessorFor(key)?.key ?? key;
}
