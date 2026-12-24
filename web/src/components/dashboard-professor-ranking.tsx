"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type MouseEvent as ReactMouseEvent } from "react";
import { Avatar, Breadcrumbs, Card, Input, ListBox, ScrollShadow, Typography } from "@heroui/react";
import { defaultAvatarFor } from "@/lib/default-avatar";
import { ArrowDown, ArrowLeft, ArrowUp, ChevronRight, RotateCcw, Search, Star, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { academicOptions } from "@/lib/academic-offer";
import type { ReviewRow } from "@/lib/db";
import type { Professor, RankingSubject } from "@/lib/professors";
import { cleanProfessorCourses } from "@/lib/professor-courses";
import { ProfessorExplorer } from "@/components/professor-explorer";
import { publicProfessorIndex } from "@/lib/public-professors";
import { facultyNamesWithSchedule, matchesPdfCourse, pdfCourseKey, profileFacultyLabels, rankingSubjectLabels, ratingScore } from "@/lib/ranking-facets";
import { matchesTeacherQuery, teacherCluster } from "@/lib/teacher-names";

const campuses = ["Tijuana", "Mexicali", "Ensenada"] as const;

function normalizedName(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
}

const publicProfessors = publicProfessorIndex.map((entry) => {
  const courses = cleanProfessorCourses(entry.subjects);
  const mentionByName = new Map(entry.subjects.map((subject) => [subject.name, subject.mentions ?? 1]));
  return {
    ...entry,
    // Always expose catalog titles on subjects so ranking profiles never show raw MisProfesores junk.
    subjects: courses.map((name) => ({ name, mentions: mentionByName.get(name) ?? 1 })),
    key: `misprofesores:${entry.id}`,
    rating: entry.rating_10 / 2,
    courses,
  };
});
const publicCatalogKeys = new Set(publicProfessors.map((entry) => normalizedName(entry.catalog_key)));
type BoardEntry = { professor: Professor; rating: number | null; count: number };
type Board = { key: string; title: string; entries: BoardEntry[]; reviewedCount: number; score: number };
const asProfessor = (entry: typeof publicProfessors[number]): Professor => ({ key: entry.key, name: entry.name, careers: [], courses: entry.courses, groups: 0 });

function makeBoards(entries: typeof publicProfessors, localEntries: BoardEntry[], labels: {
  key: string; title: string;
  includes: (entry: typeof publicProfessors[number]) => boolean;
  includesLocal: (entry: BoardEntry) => boolean;
}[], priorVotes = 5, limit = 7, includeEmpty = false): Board[] {
  const entryScore = (entry: BoardEntry) => entry.rating === null ? -1 : ratingScore([{ rating: entry.rating, count: entry.count }]);
  return labels.map(({ key, title, includes, includesLocal }) => {
    const matchedProfiles = entries.filter(includes);
    const publicKeys = new Set(matchedProfiles.flatMap((entry) => [teacherCluster(entry.catalog_key), teacherCluster(entry.name)]));
    const matchedLocal = localEntries.filter(includesLocal);
    const locallyRatedKeys = new Set(matchedLocal.filter((entry) => entry.rating !== null).map((entry) => teacherCluster(entry.professor.key)));
    const all: BoardEntry[] = [
      ...matchedProfiles.filter((entry) => !locallyRatedKeys.has(teacherCluster(entry.catalog_key)) && !locallyRatedKeys.has(teacherCluster(entry.name))).map((entry) => ({ professor: asProfessor(entry), rating: entry.rating_count > 0 ? entry.rating : null, count: entry.rating_count })),
      ...matchedLocal.filter((entry) => entry.rating !== null || !publicKeys.has(teacherCluster(entry.professor.key))),
    ];
    all.sort((a, b) => entryScore(b) - entryScore(a) || b.count - a.count || a.professor.name.localeCompare(b.professor.name, "es"));
    const rated = all.filter((entry): entry is BoardEntry & { rating: number } => entry.rating !== null);
    return { key, title, entries: all.slice(0, limit), reviewedCount: rated.length, score: rated.length ? ratingScore(rated, priorVotes) : -1 };
  }).filter((board) => includeEmpty || board.entries.length > 0).sort((a, b) => b.score - a.score || b.reviewedCount - a.reviewedCount || a.title.localeCompare(b.title, "es"));
}

const valleSaludFaculty = "Facultad de Ciencias de la Salud, Valle de las Palmas";
const valleFcitecFaculty = "Facultad de Ciencias de la Ingeniería y Tecnología, Valle de las Palmas";

function facultyBoardsToShow(boards: Board[], campusName: string, viewerFaculty: string | null) {
  const chosen: Board[] = [];
  const seen = new Set<string>();
  const prefer = [
    viewerFaculty && boards.some((board) => board.key === viewerFaculty) ? viewerFaculty : null,
    campusName === "Tijuana" ? valleSaludFaculty : null,
    campusName === "Tijuana" ? valleFcitecFaculty : null,
  ].filter((value): value is string => Boolean(value));
  for (const key of prefer) {
    const board = boards.find((entry) => entry.key === key);
    if (!board || seen.has(board.key)) continue;
    chosen.push(board);
    seen.add(board.key);
  }
  for (const board of boards) {
    if (seen.has(board.key)) continue;
    chosen.push(board);
    seen.add(board.key);
  }
  return chosen;
}

export function DashboardProfessorRanking({ professors, reviews, rankingSubjects, viewerFaculty = null, routeProfessorKey = null, onProfessorSelection }: {
  professors: Professor[];
  reviews: ReviewRow[];
  rankingSubjects: RankingSubject[];
  viewerFaculty?: string | null;
  routeProfessorKey?: string | null;
  onProfessorSelection?: (key: string | null) => void;
}) {
  const [campus, setCampus] = useState("");
  const [faculty, setFaculty] = useState("");
  const [subject, setSubject] = useState("");
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [selectedKey, setSelectedKey] = useState(routeProfessorKey ?? "");
  const [detailMode, setDetailMode] = useState<"inline" | "fullscreen" | null>(routeProfessorKey ? "fullscreen" : null);
  useEffect(() => {
    if (selectedKey === (routeProfessorKey ?? "")) return;
    setSelectedKey(routeProfessorKey ?? "");
    setDetailMode(routeProfessorKey ? "fullscreen" : null);
  }, [routeProfessorKey]);
  const detailRef = useRef<HTMLDivElement>(null);
  const chipRail = useRef<HTMLDivElement>(null);
  const chipDrag = useRef({ active: false, moved: false, pointerId: -1, startX: 0, scrollLeft: 0 });
  const [draggingChips, setDraggingChips] = useState(false);
  const [chipFade, setChipFade] = useState({ left: false, right: false });
  const [previousPositions, setPreviousPositions] = useState<Record<string, number>>({});
  const professorByKey = useMemo(() => new Map(professors.map((professor) => [professor.key, professor])), [professors]);
  const localByName = useMemo(() => new Map(professors.map((professor) => [normalizedName(professor.key), professor])), [professors]);
  const localByCluster = useMemo(() => new Map(professors.map((professor) => [teacherCluster(professor.key), professor])), [professors]);
  const leaders = useMemo(() => campuses.map((campus) => {
    const byProfessor = new Map<string, { sum: number; count: number }>();
    for (const review of reviews) {
      const local = localByName.get(normalizedName(review.teacher_key)) ?? localByCluster.get(teacherCluster(review.teacher_key));
      const key = local?.key ?? review.teacher_key;
      if (review.campus !== campus || !professorByKey.has(key)) continue;
      const current = byProfessor.get(key) ?? { sum: 0, count: 0 };
      current.sum += review.rating;
      current.count++;
      byProfessor.set(key, current);
    }
    const reviewed = [...byProfessor].map(([key, score]) => ({ professor: professorByKey.get(key)!, rating: score.sum / score.count, count: score.count }))
      .sort((a, b) => b.rating - a.rating || b.count - a.count || a.professor.name.localeCompare(b.professor.name, "es"));
    const reviewedClusters = new Set(reviewed.map((entry) => teacherCluster(entry.professor.key)));
    const external: BoardEntry[] = [];
    const externalSeen = new Set<string>();
    for (const entry of publicProfessors.filter((item) => item.campuses.includes(campus) && item.rating_count > 0)
      .sort((a, b) => ((b.rating_10 * b.rating_count + 35) / (b.rating_count + 5)) - ((a.rating_10 * a.rating_count + 35) / (a.rating_count + 5)) || b.rating_count - a.rating_count)) {
      const cluster = teacherCluster(entry.catalog_key) || teacherCluster(entry.name);
      if (reviewedClusters.has(cluster) || externalSeen.has(cluster)) continue;
      const local = localByCluster.get(teacherCluster(entry.catalog_key)) ?? localByCluster.get(teacherCluster(entry.name));
      externalSeen.add(cluster);
      external.push({
        professor: local ? { ...local, name: entry.name, courses: entry.courses.length ? entry.courses : local.courses } : asProfessor(entry),
        rating: entry.rating,
        count: entry.rating_count,
      });
    }
    const rankedClusters = new Set([...reviewed, ...external].map((entry) => teacherCluster(entry.professor.key)));
    const unreviewed = professors.filter((professor) => !rankedClusters.has(teacherCluster(professor.key)) && professor.locations?.some((location) => location.campus === campus))
      .sort((a, b) => b.groups - a.groups || a.name.localeCompare(b.name, "es"))
      .map((professor) => ({ professor, rating: null, count: 0 }));
    const ranked = [...reviewed, ...external].sort((a, b) => ((b.rating * b.count + 17.5) / (b.count + 5)) - ((a.rating * a.count + 17.5) / (a.count + 5)) || b.count - a.count);
    return { campus, entries: [...ranked, ...unreviewed].slice(0, 7), reviewedCount: ranked.length };
  }), [reviews, professorByKey, localByName, localByCluster, professors]);
  const currentPositions = useMemo(() => Object.fromEntries(leaders.flatMap(({ campus, entries }) => entries.map(({ professor }, index) => [`${campus}:${professor.key}`, index + 1]))), [leaders]);
  useEffect(() => {
    const saved = window.localStorage.getItem("uabc-professor-ranks");
    if (saved) { try { setPreviousPositions(JSON.parse(saved)); } catch { /* Old ranking snapshot is ignored. */ } }
    window.localStorage.setItem("uabc-professor-ranks", JSON.stringify(currentPositions));
  }, [currentPositions]);
  const publicClusters = useMemo(() => new Set(publicProfessors.flatMap((entry) => [teacherCluster(entry.catalog_key), teacherCluster(entry.name)])), []);
  const suggestions = useMemo(() => query.trim() ? [...publicProfessors.map((entry) => ({ key: entry.key, name: entry.name, careers: [], courses: entry.courses, groups: 0 })), ...professors.filter((professor) => !publicCatalogKeys.has(normalizedName(professor.key)) && !publicClusters.has(teacherCluster(professor.key)))]
    .filter((professor) => matchesTeacherQuery(professor.name, professor.courses, query.trim())).slice(0, 12) : [], [professors, publicClusters, query]);
  const selectedPublic = useMemo(() => publicProfessors.find((entry) => entry.key === selectedKey), [selectedKey]);
  const campusProfiles = useMemo(() => publicProfessors.filter((entry) => campus && entry.campuses.includes(campus)), [campus]);
  const campusProfileFaculties = useMemo(() => new Map(campusProfiles.map((entry) => [entry.key, facultyNamesWithSchedule(
    [...entry.departments, ...(entry.school_names ?? [])],
    campus,
    localByName.get(normalizedName(entry.catalog_key))?.locations,
    entry.courses,
  )])), [campusProfiles, campus, localByName]);
  const campusLocalEntries = useMemo(() => {
    const scores = new Map<string, { sum: number; count: number }>();
    for (const review of reviews) {
      if (review.campus !== campus) continue;
      const key = localByName.get(normalizedName(review.teacher_key))?.key ?? review.teacher_key;
      const current = scores.get(key) ?? { sum: 0, count: 0 };
      current.sum += review.rating; current.count++;
      scores.set(key, current);
    }
    return professors.filter((professor) => professor.locations?.some((location) => location.campus === campus)).map((professor): BoardEntry => {
      const score = scores.get(professor.key);
      return { professor, rating: score ? score.sum / score.count : null, count: score?.count ?? 0 };
    });
  }, [campus, professors, reviews, localByName]);
  const facultyBoards = useMemo(() => makeBoards(campusProfiles, campusLocalEntries, [...new Set(academicOptions.filter((option) => option.campus === campus).map((option) => option.faculty))].map((name) => ({
    key: name, title: name, includes: (entry: typeof publicProfessors[number]) => campusProfileFaculties.get(entry.key)?.includes(name) ?? false,
    includesLocal: (entry: BoardEntry) => entry.professor.locations?.some((location) => location.campus === campus && location.faculty === name) ?? false,
  })), 100, Infinity, true), [campusProfiles, campusLocalEntries, campus, campusProfileFaculties]);
  const facultyProfiles = useMemo(() => campusProfiles.filter((entry) => campusProfileFaculties.get(entry.key)?.includes(faculty)), [campusProfiles, campusProfileFaculties, faculty]);
  const facultyLocalEntries = useMemo(() => campusLocalEntries.filter((entry) => entry.professor.locations?.some((location) => location.campus === campus && location.faculty === faculty)), [campusLocalEntries, campus, faculty]);
  const facultyProfileCourses = useMemo(() => new Map(facultyProfiles.map((entry) => {
    const localCourses = localByName.get(normalizedName(entry.catalog_key))?.locations
      ?.filter((location) => location.campus === campus && location.faculty === faculty)
      .flatMap((location) => location.courses) ?? [];
    const profileCourses = profileFacultyLabels(entry, campus).includes(faculty) ? entry.courses : [];
    return [entry.key, [...new Set([...profileCourses, ...localCourses])]];
  })), [facultyProfiles, localByName, campus, faculty]);
  const subjectBoards = useMemo(() => {
    if (!faculty) return [];
    const pdfSubjects = rankingSubjects.filter((item) => item.campus === campus && item.faculty === faculty);
    const labels = rankingSubjectLabels(pdfSubjects, facultyProfiles.flatMap((entry) => entry.courses), rankingSubjects);
    const subjectsByKey = new Map(labels.map((item) => [item.key, item]));
    const profilesBySubject = new Map<string, Map<string, typeof publicProfessors[number]>>();
    const localBySubject = new Map<string, Map<string, BoardEntry>>();
    const resolvedCourses = new Map<string, typeof labels[number] | undefined>();
    const resolveSubject = (course: string) => {
      if (resolvedCourses.has(course)) return resolvedCourses.get(course);
      const exact = subjectsByKey.get(pdfCourseKey(course));
      const found = exact ?? pdfSubjects.find((item) => matchesPdfCourse(course, item.name));
      resolvedCourses.set(course, found);
      return found;
    };
    for (const entry of facultyProfiles) for (const course of facultyProfileCourses.get(entry.key) ?? []) {
      const found = resolveSubject(course);
      if (!found) continue;
      const profiles = profilesBySubject.get(found.key) ?? new Map();
      profiles.set(entry.key, entry);
      profilesBySubject.set(found.key, profiles);
    }
    for (const entry of facultyLocalEntries) for (const location of entry.professor.locations ?? []) {
      if (location.campus !== campus || location.faculty !== faculty) continue;
      for (const course of location.courses) {
        const key = pdfCourseKey(course);
        if (!key) continue;
        if (!subjectsByKey.has(key)) subjectsByKey.set(key, { key, name: course });
        const local = localBySubject.get(key) ?? new Map();
        local.set(entry.professor.key, entry);
        localBySubject.set(key, local);
      }
    }
    return [...subjectsByKey.values()].map(({ key, name: title }) => makeBoards(
      [...(profilesBySubject.get(key)?.values() ?? [])],
      [...(localBySubject.get(key)?.values() ?? [])],
      [{ key, title, includes: () => true, includesLocal: () => true }],
      5, Infinity, false,
    )[0]).filter(Boolean).sort((a, b) => b.score - a.score || b.reviewedCount - a.reviewedCount || a.title.localeCompare(b.title, "es"));
  }, [rankingSubjects, facultyProfiles, facultyLocalEntries, facultyProfileCourses, campus, faculty]);
  const visibleFacultyBoards = facultyBoardsToShow(facultyBoards, campus, viewerFaculty);
  const boards: Board[] = !campus ? leaders.map(({ campus: name, entries, reviewedCount }) => ({ key: name, title: name, entries, reviewedCount, score: 0 }))
    : !faculty ? visibleFacultyBoards : !subject ? subjectBoards : subjectBoards.filter((board) => board.key === subject);
  const heading = !campus ? "Ranking por campus" : !faculty ? `Facultades en ${campus}` : !subject ? `Materias en ${faculty}` : subjectBoards.find((board) => board.key === subject)?.title ?? "Materia";
  const phase = !campus ? 0 : !faculty ? 1 : !subject ? 2 : 3;
  const phaseLabel = ["Campus", "Facultad", "Materia"][phase];
  const phaseOptions = phase === 0 ? campuses.map((name) => ({ key: name, title: name })) : phase === 1 ? facultyBoardsToShow(facultyBoards, campus, viewerFaculty) : phase === 2 ? subjectBoards : [];
  const facultyHasLocalTeachers = Boolean(faculty) && facultyLocalEntries.length > 0;

  useEffect(() => {
    const rail = chipRail.current;
    if (!rail) return;
    rail.scrollLeft = 0;
    const measure = () => setChipFade({ left: rail.scrollLeft > 2, right: rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 2 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const max = rail.scrollWidth - rail.clientWidth;
      const distance = event.deltaY * (event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? rail.clientWidth : 1);
      const next = Math.max(0, Math.min(max, rail.scrollLeft + distance));
      if (next !== rail.scrollLeft) {
        event.preventDefault();
        rail.scrollTo({ left: next, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
    };
    rail.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("resize", measure);
    return () => { observer.disconnect(); rail.removeEventListener("wheel", onWheel); window.removeEventListener("resize", measure); };
  }, [phase, phaseOptions.length]);

  function startChipDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const rail = chipRail.current;
    if (!rail || event.pointerType !== "mouse" || event.button !== 0 || rail.scrollWidth <= rail.clientWidth) return;
    chipDrag.current = { active: true, moved: false, pointerId: event.pointerId, startX: event.clientX, scrollLeft: rail.scrollLeft };
  }

  function moveChipDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const rail = chipRail.current;
    const drag = chipDrag.current;
    if (!rail || !drag.active || drag.pointerId !== event.pointerId) return;
    const distance = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(distance) > 5) {
      drag.moved = true;
      rail.setPointerCapture(event.pointerId);
      setDraggingChips(true);
    }
    if (drag.moved) { rail.scrollLeft = drag.scrollLeft - distance; event.preventDefault(); }
  }

  function endChipDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const rail = chipRail.current;
    const drag = chipDrag.current;
    if (!drag.active || drag.pointerId !== event.pointerId) return;
    drag.active = false;
    if (rail?.hasPointerCapture(event.pointerId)) rail.releasePointerCapture(event.pointerId);
    setDraggingChips(false);
    window.setTimeout(() => { drag.moved = false; }, 0);
  }

  function stopDraggedChipClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (!chipDrag.current.moved) return;
    event.preventDefault();
    event.stopPropagation();
  }

  function clearProfessorSelection() {
    setSelectedKey("");
    setDetailMode(null);
    onProfessorSelection?.(null);
  }

  function choosePhaseOption(key: string) {
    if (phase === 0) { setCampus(key); setFaculty(""); setSubject(""); }
    if (phase === 1) { setFaculty(key); setSubject(""); }
    if (phase === 2) setSubject(key);
    clearProfessorSelection(); setQuery("");
  }

  function goBack() {
    if (phase === 3) setSubject("");
    else if (phase === 2) setFaculty("");
    else if (phase === 1) setCampus("");
    clearProfessorSelection(); setQuery("");
  }

  function resetRanking() {
    setCampus(""); setFaculty(""); setSubject(""); clearProfessorSelection(); setQuery("");
  }

  function returnToFaculty() {
    setFaculty(""); setSubject(""); clearProfessorSelection(); setQuery("");
  }

  function selectProfessor(professor: Professor, mode: "inline" | "fullscreen") {
    setSelectedKey(professor.key);
    setDetailMode(mode);
    onProfessorSelection?.(professor.key);
    setQuery(professor.name);
    setFocused(false);
  }

  useEffect(() => {
    if (!selectedKey || detailMode !== "inline") return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frame = window.requestAnimationFrame(() => {
      detailRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [selectedKey, detailMode]);

  useEffect(() => {
    if (detailMode !== "fullscreen") return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") clearProfessorSelection(); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [detailMode]);

  return <div className="dashboard-ranking">
    <div className="dashboard-ranking-heading"><Typography type="h2">{heading}</Typography></div>
    <div className="dashboard-ranking-facets" aria-label="Explorar ranking">
      <div className="dashboard-ranking-route">
        <Breadcrumbs className="dashboard-ranking-path" aria-label="Niveles del ranking" separator="/">
          <Breadcrumbs.Item onPress={resetRanking}>{campus || "Campus"}</Breadcrumbs.Item>
          {phase >= 1 && <Breadcrumbs.Item onPress={returnToFaculty}>{faculty || "Facultad"}</Breadcrumbs.Item>}
          {phase >= 2 && <Breadcrumbs.Item>{subject ? subjectBoards.find((board) => board.key === subject)?.title : "Materia"}</Breadcrumbs.Item>}
        </Breadcrumbs>
        {phase > 0 && <div className="dashboard-ranking-navigation">
          <button type="button" onClick={goBack}><ArrowLeft size={16} aria-hidden="true" /> Volver a {phase === 1 ? "campus" : phase === 2 ? "facultades" : "materias"}</button>
          <button type="button" onClick={resetRanking}><RotateCcw size={16} aria-hidden="true" /> Ver todos los campus</button>
        </div>}
      </div>
      {phase < 3 && <div key={phase} className="dashboard-ranking-facet-row" data-phase={phase}>
        <span className="dashboard-ranking-facet-label">{phaseLabel}</span>
        <div className="dashboard-ranking-chip-viewport" data-fade-left={chipFade.left} data-fade-right={chipFade.right}>
          <div ref={chipRail} className="dashboard-ranking-chips" data-dragging={draggingChips} onPointerDown={startChipDrag} onPointerMove={moveChipDrag} onPointerUp={endChipDrag} onPointerCancel={endChipDrag} onClickCapture={stopDraggedChipClick} onScroll={() => {
            const rail = chipRail.current;
            if (rail) setChipFade({ left: rail.scrollLeft > 2, right: rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 2 });
          }}>
            {phaseOptions.map((option) => <button type="button" key={option.key} title={option.title} onClick={() => choosePhaseOption(option.key)}><span>{option.title}</span><ChevronRight size={14} aria-hidden="true" /></button>)}
          </div>
        </div>
      </div>}
    </div>
    <AnimatePresence mode="wait" initial={false}><motion.div key={`${campus}:${faculty}:${subject}`} className="dashboard-ranking-grid" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
      {boards.map(({ key, title, entries, reviewedCount }) => <Card className="dashboard-ranking-card" key={key}>
        <div className="dashboard-ranking-card-header"><Typography type="h3">{title}</Typography><span aria-label={`${reviewedCount} docentes calificados`}>{reviewedCount}</span></div>
        <ScrollShadow className="dashboard-ranking-scroll" size={16}>
          {entries.length ? <ListBox aria-label={`Ranking de ${title}`} className="dashboard-ranking-list">
            {entries.map(({ professor, rating, count }, index) => {
              const previous = previousPositions[`${key}:${professor.key}`];
              const movement = !campus && previous && previous !== index + 1 && rating !== null ? previous - (index + 1) : 0;
              return <ListBox.Item id={`${key}-${professor.key}`} textValue={professor.name} key={professor.key} className="dashboard-ranking-row" data-selected={selectedKey === professor.key || undefined} onAction={() => selectProfessor(professor, "inline")}>
              <span className="dashboard-ranking-place" data-medal={index < 3 ? ["gold", "silver", "bronze"][index] : undefined}>{index + 1}</span>
              <Avatar size="sm"><Avatar.Image src={defaultAvatarFor(professor.name)} alt="" /><Avatar.Fallback>{professor.name.slice(0, 1)}</Avatar.Fallback></Avatar>
              <span className="dashboard-ranking-name">{professor.name}<span className="dashboard-ranking-stars" aria-label={rating === null ? "Sin calificación" : `${rating.toFixed(1)} de 5, ${count} valoraciones${professor.key.startsWith("misprofesores:") ? " en MisProfesores" : " en UABC.app"}`}>{Array.from({ length: 5 }, (_, star) => <Star key={star} size={12} fill={rating !== null && star < Math.round(rating) ? "currentColor" : "none"} />)}{rating !== null && <small>{rating.toFixed(1)}</small>}</span></span>
              <span className="dashboard-ranking-movement" data-direction={movement > 0 ? "up" : movement < 0 ? "down" : undefined} aria-label={movement > 0 ? `Subió ${movement} puestos` : movement < 0 ? `Bajó ${-movement} puestos` : "Sin cambio registrado"}>{movement > 0 ? <><ArrowUp size={14} />{movement}</> : movement < 0 ? <><ArrowDown size={14} />{-movement}</> : "—"}</span>
            </ListBox.Item>;
            })}
          </ListBox> : <p className="dashboard-ranking-empty">Aún no hay valoraciones.{phase >= 1 && !facultyHasLocalTeachers ? " La cobertura de horarios locales es limitada; prueba buscar por nombre abajo." : ""}</p>}
        </ScrollShadow>
      </Card>)}
      {!boards.length && <p className="dashboard-ranking-empty">{phase >= 2
        ? (facultyHasLocalTeachers
          ? "Aún no hay materias registradas para esta facultad."
          : "Aún no hay docentes con horario local en esta facultad. Busca por nombre abajo; la cobertura de Valle/Salud todavía es limitada.")
        : "Aún no hay valoraciones para esta selección."}</p>}
    </motion.div></AnimatePresence>
    <div className="dashboard-ranking-search-area">
      <Typography type="h3">Buscar profesor</Typography>
      <div className="dashboard-ranking-search"><Search size={18} aria-hidden="true" /><Input aria-label="Buscar profesor o materia" placeholder="Nombre del profesor o materia" value={query} onChange={(event) => { setQuery(event.target.value); clearProfessorSelection(); }} onFocus={() => setFocused(true)} onBlur={() => window.setTimeout(() => setFocused(false), 150)} data-cuelume-type="" /></div>
      {focused && query.trim() && <div className="dashboard-ranking-suggestions" role="listbox" aria-label="Sugerencias de profesores">
        {suggestions.length ? suggestions.map((professor) => <button key={professor.key} type="button" role="option" aria-selected={false} onMouseDown={(event) => event.preventDefault()} onClick={() => selectProfessor(professor, "fullscreen")}>{professor.name}<small>{professor.courses[0]}</small></button>) : <p>No encontramos profesores.</p>}
      </div>}
    </div>
    {selectedKey && detailMode === "inline" && <div className="dashboard-ranking-detail" ref={detailRef}>
      <ProfessorExplorer key={selectedKey} professors={professors} reviews={reviews} signedIn selectedProfessorKey={selectedKey} publicProfile={selectedPublic} />
    </div>}
    {selectedKey && detailMode === "fullscreen" && <div className="professor-detail-fullscreen" role="dialog" aria-modal="true" aria-label={`Perfil de ${selectedPublic?.name ?? professorByKey.get(selectedKey)?.name ?? "profesor"}`}>
      <div className="professor-detail-fullscreen-backdrop" onClick={clearProfessorSelection} aria-hidden="true" />
      <div className="professor-detail-fullscreen-panel">
        <button type="button" className="professor-detail-fullscreen-close" aria-label="Cerrar perfil" onClick={clearProfessorSelection}><X size={20} strokeWidth={1.8} aria-hidden="true" /></button>
        <ProfessorExplorer key={selectedKey} professors={professors} reviews={reviews} signedIn selectedProfessorKey={selectedKey} publicProfile={selectedPublic} />
      </div>
    </div>}
  </div>;
}
