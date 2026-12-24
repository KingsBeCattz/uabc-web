"use client";

import { startTransition, useDeferredValue, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type MouseEvent as ReactMouseEvent } from "react";
import { Avatar, Breadcrumbs, Card, Input, ListBox, ScrollShadow, Typography } from "@heroui/react";
import { defaultAvatarFor } from "@/lib/default-avatar";
import { ArrowDown, ArrowLeft, ArrowUp, ChevronRight, Plus, RotateCcw, Search, Star } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { academicOptions } from "@/lib/academic-offer";
import type { ReviewRow } from "@/lib/db";
import type { Professor, RankingSubject } from "@/lib/professors";
import { cleanProfessorCourses } from "@/lib/professor-courses";
import { ProfessorExplorer } from "@/components/professor-explorer";
import { SuggestProfessorForm } from "@/components/suggest-professor-form";
import { publicProfessorIndex } from "@/lib/public-professors";
import { facultyNamesWithSchedule, matchesPdfCourse, pdfCourseKey, profileFacultyLabels, rankingSubjectLabels, ratingScore } from "@/lib/ranking-facets";
import { buildRankingSearchIndex, rankRankingSearchHitsFromIndex, type HighlightPart, type RankingSearchHit, type RankingSearchIndex, type RankingSearchRecord } from "@/lib/ranking-search";
import { rankingEmptySearchCta } from "@/lib/professor-reports";
import { createTeacherSeen, sameTeacher, teacherCluster } from "@/lib/teacher-names";

const campuses = ["Tijuana", "Mexicali", "Ensenada"] as const;

function normalizedName(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
}

const publicProfessors = publicProfessorIndex.map((entry) => {
  const courses = cleanProfessorCourses(entry.subjects);
  return {
    ...entry,
    key: `misprofesores:${entry.id}`,
    rating: entry.rating_10 / 2,
    courses,
  };
});
type BoardEntry = { professor: Professor; rating: number | null; count: number };
type Board = { key: string; title: string; entries: BoardEntry[]; reviewedCount: number; score: number };
const asProfessor = (entry: typeof publicProfessors[number]): Professor => ({ key: entry.key, name: entry.name, careers: [], courses: entry.courses, groups: 0 });

function teacherAlreadySeen(seen: ReturnType<typeof createTeacherSeen>, ...labels: string[]) {
  return seen.checkAndAdd(...labels);
}

function makeBoards(entries: typeof publicProfessors, localEntries: BoardEntry[], labels: {
  key: string; title: string;
  includes: (entry: typeof publicProfessors[number]) => boolean;
  includesLocal: (entry: BoardEntry) => boolean;
}[], priorVotes = 5, limit = 7, includeEmpty = false): Board[] {
  const entryScore = (entry: BoardEntry) => entry.rating === null ? -1 : ratingScore([{ rating: entry.rating, count: entry.count }]);
  return labels.map(({ key, title, includes, includesLocal }) => {
    const profileSeen = createTeacherSeen();
    const matchedProfiles = entries.filter(includes).filter((entry) => !teacherAlreadySeen(profileSeen, entry.catalog_key, entry.name));
    const publicNames = matchedProfiles.flatMap((entry) => [entry.catalog_key, entry.name]);
    const matchedLocal = localEntries.filter(includesLocal);
    const locallyRated = matchedLocal.filter((entry) => entry.rating !== null);
    const all: BoardEntry[] = [
      ...matchedProfiles.filter((entry) => !locallyRated.some((item) => sameTeacher(item.professor.key, entry.catalog_key) || sameTeacher(item.professor.key, entry.name) || sameTeacher(item.professor.name, entry.name))).map((entry) => ({ professor: asProfessor(entry), rating: entry.rating_count > 0 ? entry.rating : null, count: entry.rating_count })),
      ...matchedLocal.filter((entry) => entry.rating !== null || !publicNames.some((name) => sameTeacher(entry.professor.key, name) || sameTeacher(entry.professor.name, name))),
    ];
    const unique: BoardEntry[] = [];
    const uniqueSeen = createTeacherSeen();
    for (const entry of all) {
      if (teacherAlreadySeen(uniqueSeen, entry.professor.key, entry.professor.name)) continue;
      unique.push(entry);
    }
    unique.sort((a, b) => entryScore(b) - entryScore(a) || b.count - a.count || a.professor.name.localeCompare(b.professor.name, "es"));
    const rated = unique.filter((entry): entry is BoardEntry & { rating: number } => entry.rating !== null);
    return { key, title, entries: unique.slice(0, limit), reviewedCount: rated.length, score: rated.length ? ratingScore(rated, priorVotes) : -1 };
  }).filter((board) => includeEmpty || board.entries.length > 0).sort((a, b) => b.score - a.score || b.reviewedCount - a.reviewedCount || a.title.localeCompare(b.title, "es"));
}

const valleSaludFaculty = "Facultad de Ciencias de la Salud, Valle de las Palmas";
const valleFcitecFaculty = "Facultad de Ciencias de la Ingeniería y Tecnología, Valle de las Palmas";

function Highlighted({ parts }: { parts: HighlightPart[] }) {
  return parts.map((part, index) => part.match ? <mark key={index}>{part.text}</mark> : <span key={index}>{part.text}</span>);
}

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

function RankingSearchField({ index, listId, onSelect }: { index: RankingSearchIndex; listId: string; onSelect: (hit: RankingSearchHit) => void }) {
  const [query, setQuery] = useState("");
  const [filterQuery, setFilterQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeHit, setActiveHit] = useState(0);
  const [suggesting, setSuggesting] = useState(false);
  const deferredQuery = useDeferredValue(filterQuery);
  const hits = useMemo(() => rankRankingSearchHitsFromIndex(index, deferredQuery), [index, deferredQuery]);
  const hitsPending = query.trim() !== deferredQuery.trim();
  const empty = !hitsPending ? rankingEmptySearchCta(deferredQuery, hits.length) : null;
  const reduceMotion = useReducedMotion();
  const panelMotion = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: reduceMotion ? 0 : 0.2 } };
  useEffect(() => { setActiveHit(0); }, [deferredQuery]);

  function onSearchKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      if (suggesting) {
        event.preventDefault();
        setSuggesting(false);
      } else if (searchOpen) {
        event.preventDefault();
        setSearchOpen(false);
      } else if (query) { setQuery(""); startTransition(() => setFilterQuery("")); }
      return;
    }
    if (suggesting) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSearchOpen(true);
      setActiveHit((index) => Math.min(Math.max(hits.length - 1, 0), index + (searchOpen ? 1 : 0)));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveHit((index) => Math.max(0, index - 1));
      return;
    }
    if (event.key === "Enter" && searchOpen && hits[activeHit]) {
      event.preventDefault();
      onSelect(hits[activeHit]);
    }
  }

  return <>
    <div className="dashboard-ranking-search"><Search size={16} aria-hidden="true" /><Input aria-label="Buscar profesor o materia" placeholder="Buscar profesor" value={query} aria-autocomplete="list" aria-expanded={searchOpen && Boolean(query.trim())} aria-controls={listId} aria-activedescendant={searchOpen && query.trim() && hits[activeHit] ? `${listId}-${activeHit}` : undefined} autoComplete="off" spellCheck={false} onChange={(event) => { const next = event.target.value; setQuery(next); setSuggesting(false); setSearchOpen(true); startTransition(() => setFilterQuery(next)); }} onFocus={() => { if (query.trim() || suggesting) setSearchOpen(true); }} onBlur={() => { if (!suggesting) window.setTimeout(() => setSearchOpen(false), 120); }} onKeyDown={onSearchKeyDown} data-cuelume-type="" /></div>
    <AnimatePresence mode="wait" initial={false}>
      {suggesting ? <motion.div key="suggest-form" className="dashboard-ranking-suggest" role="dialog" aria-label="Sugerir un profesor" {...panelMotion}>
        <SuggestProfessorForm initialName={query} onClose={() => { setSuggesting(false); setSearchOpen(false); }} />
      </motion.div> : searchOpen && query.trim() ? <motion.div key="suggestions" className="dashboard-ranking-suggestions" id={listId} role="listbox" aria-label="Sugerencias de profesores" data-empty={empty ? "true" : undefined} {...panelMotion}>
        {hits.length ? hits.map((hit, index) => <button className="dashboard-ranking-hit" id={`${listId}-${index}`} key={hit.key} type="button" role="option" aria-selected={index === activeHit} data-active={index === activeHit || undefined} onMouseEnter={() => setActiveHit(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => onSelect(hit)}>
          <Avatar size="sm"><Avatar.Image src={defaultAvatarFor(hit.name)} alt="" /><Avatar.Fallback>{hit.name.slice(0, 1)}</Avatar.Fallback></Avatar>
          <span className="dashboard-ranking-hit-copy"><span className="dashboard-ranking-hit-name"><Highlighted parts={hit.nameParts} /></span>{hit.detail ? <small className="dashboard-ranking-hit-meta"><Highlighted parts={hit.detailParts} /></small> : null}</span>
        </button>) : empty ? <div className="dashboard-ranking-empty-search">
          <p>{empty.message}</p>
          <button className="dashboard-ranking-suggest-cta" type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => setSuggesting(true)}><Plus size={16} aria-hidden="true" />{empty.cta}</button>
        </div> : null}
      </motion.div> : null}
    </AnimatePresence>
  </>;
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
  const [selectedKey, setSelectedKey] = useState(routeProfessorKey ?? "");
  const searchListId = useId();
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    if (selectedKey === (routeProfessorKey ?? "")) return;
    setSelectedKey(routeProfessorKey ?? "");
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
  const searchRecords = useMemo(() => {
    const seen = createTeacherSeen();
    const records: RankingSearchRecord[] = [];
    for (const entry of publicProfessors) {
      if (teacherAlreadySeen(seen, entry.catalog_key, entry.name)) continue;
      records.push({
        key: entry.key,
        name: entry.name,
        catalogKey: entry.catalog_key,
        courses: entry.courses,
        campuses: entry.campuses,
        faculties: [...new Set(entry.campuses.flatMap((campusName) => profileFacultyLabels(entry, campusName)))],
        rating: entry.rating_count > 0 ? entry.rating : null,
        count: entry.rating_count,
      });
    }
    for (const professor of professors) {
      if (teacherAlreadySeen(seen, professor.key, professor.name)) continue;
      records.push({
        key: professor.key,
        name: professor.name,
        courses: professor.courses,
        campuses: [...new Set((professor.locations ?? []).map((location) => location.campus))],
        faculties: [...new Set((professor.locations ?? []).map((location) => location.faculty))],
        rating: null,
        count: 0,
      });
    }
    return records;
  }, [professors]);
  const searchIndex = useMemo(() => buildRankingSearchIndex(searchRecords), [searchRecords]);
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
    const external: { professor: Professor; rating: number; count: number }[] = [];
    const externalSeen = createTeacherSeen();
    for (const entry of reviewed) externalSeen.add(entry.professor.key);
    for (const entry of publicProfessors.filter((item) => item.campuses.includes(campus) && item.rating_count > 0)
      .sort((a, b) => ((b.rating_10 * b.rating_count + 35) / (b.rating_count + 5)) - ((a.rating_10 * a.rating_count + 35) / (a.rating_count + 5)) || b.rating_count - a.rating_count)) {
      if (teacherAlreadySeen(externalSeen, entry.catalog_key, entry.name)) continue;
      const local = localByCluster.get(teacherCluster(entry.catalog_key)) ?? localByCluster.get(teacherCluster(entry.name));
      external.push({
        professor: local ? { ...local, name: entry.name, courses: entry.courses.length ? entry.courses : local.courses } : asProfessor(entry),
        rating: entry.rating,
        count: entry.rating_count,
      });
    }
    const ranked = [...reviewed, ...external].sort((a, b) => ((b.rating * b.count + 17.5) / (b.count + 5)) - ((a.rating * a.count + 17.5) / (a.count + 5)) || b.count - a.count);
    const previewSeen = createTeacherSeen();
    for (const entry of ranked) previewSeen.add(entry.professor.key);
    const unreviewed = professors.filter((professor) => professor.locations?.some((location) => location.campus === campus) && !teacherAlreadySeen(previewSeen, professor.key, professor.name))
      .sort((a, b) => b.groups - a.groups || a.name.localeCompare(b.name, "es"))
      .slice(0, 7)
      .map((professor) => ({ professor, rating: null as number | null, count: 0 }));
    return { campus, ranked, preview: [...ranked, ...unreviewed].slice(0, 7), reviewedCount: ranked.length };
  }), [reviews, professorByKey, localByName, localByCluster, professors]);
  const currentPositions = useMemo(() => Object.fromEntries(leaders.flatMap(({ campus, preview }) => preview.map(({ professor }, index) => [`${campus}:${professor.key}`, index + 1]))), [leaders]);
  useEffect(() => {
    const saved = window.localStorage.getItem("uabc-professor-ranks");
    if (saved) { try { setPreviousPositions(JSON.parse(saved)); } catch { /* Old ranking snapshot is ignored. */ } }
    window.localStorage.setItem("uabc-professor-ranks", JSON.stringify(currentPositions));
  }, [currentPositions]);
  const selectedPublic = useMemo(() => {
    if (!selectedKey) return;
    const selected = professorByKey.get(selectedKey);
    return publicProfessors.find((entry) => entry.key === selectedKey
      || sameTeacher(entry.name, selected?.name ?? selectedKey)
      || sameTeacher(entry.catalog_key, selected?.key ?? selectedKey)
      || sameTeacher(entry.catalog_key, selected?.name ?? selectedKey));
  }, [selectedKey, professorByKey]);
  const campusProfiles = useMemo(() => publicProfessors.filter((entry) => campus && entry.campuses.includes(campus)), [campus]);
  const campusProfileFaculties = useMemo(() => new Map(campusProfiles.map((entry) => [entry.key, facultyNamesWithSchedule(
    [...entry.departments, ...(entry.school_names ?? [])],
    campus,
    localByName.get(normalizedName(entry.catalog_key))?.locations,
    entry.subjects.map((subject) => subject.name),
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
  const campusBoards: Board[] = leaders.map(({ campus: name, preview, reviewedCount }) => (
    { key: name, title: name, entries: preview, reviewedCount, score: 0 }
  ));
  const boards: Board[] = !campus
    ? campusBoards
    : !faculty ? visibleFacultyBoards : !subject ? subjectBoards : subjectBoards.filter((board) => board.key === subject);
  const showSearch = !campus && !selectedKey;
  const heading = selectedKey
    ? (selectedPublic?.name ?? professorByKey.get(selectedKey)?.name ?? "Profesor")
    : !campus ? "Ranking por campus" : !faculty ? `Facultades en ${campus}` : !subject ? `Materias en ${faculty}` : subjectBoards.find((board) => board.key === subject)?.title ?? "Materia";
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
    onProfessorSelection?.(null);
  }

  function choosePhaseOption(key: string) {
    if (phase === 0) { setCampus(key); setFaculty(""); setSubject(""); }
    if (phase === 1) { setFaculty(key); setSubject(""); }
    if (phase === 2) setSubject(key);
    clearProfessorSelection();
  }

  function goBack() {
    if (phase === 3) setSubject("");
    else if (phase === 2) setFaculty("");
    else if (phase === 1) setCampus("");
    clearProfessorSelection();
  }

  function resetRanking() {
    setCampus(""); setFaculty(""); setSubject(""); clearProfessorSelection();
  }

  function returnToFaculty() {
    setFaculty(""); setSubject(""); clearProfessorSelection();
  }

  function selectProfessor(professor: Professor) {
    setSelectedKey(professor.key);
    onProfessorSelection?.(professor.key);
  }

  function selectSearchHit(hit: RankingSearchHit) {
    const local = professorByKey.get(hit.key)
      ?? localByName.get(normalizedName(hit.name))
      ?? localByCluster.get(teacherCluster(hit.key))
      ?? localByCluster.get(teacherCluster(hit.name));
    selectProfessor(local ?? { key: hit.key, name: hit.name, careers: [], courses: hit.courses, groups: 0 });
  }

  useEffect(() => {
    if (!selectedKey) return;
    const frame = window.requestAnimationFrame(() => {
      detailRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [selectedKey, reduceMotion]);

  return <div className="dashboard-ranking">
    <div className="dashboard-ranking-heading"><Typography type="h2">{heading}</Typography></div>
    <div className="dashboard-ranking-facets" aria-label="Explorar ranking">
      <div className="dashboard-ranking-route">
        <Breadcrumbs className="dashboard-ranking-path" aria-label="Niveles del ranking" separator="/">
          <Breadcrumbs.Item onPress={resetRanking}>{campus || "Campus"}</Breadcrumbs.Item>
          {phase >= 1 && <Breadcrumbs.Item onPress={returnToFaculty}>{faculty || "Facultad"}</Breadcrumbs.Item>}
          {phase >= 2 && <Breadcrumbs.Item>{subject ? subjectBoards.find((board) => board.key === subject)?.title : "Materia"}</Breadcrumbs.Item>}
        </Breadcrumbs>
        {(phase > 0 || selectedKey) && <div className="dashboard-ranking-navigation">
          {selectedKey ? <button type="button" onClick={clearProfessorSelection}><ArrowLeft size={16} aria-hidden="true" /> Volver al ranking</button> : <button type="button" onClick={goBack}><ArrowLeft size={16} aria-hidden="true" /> Volver a {phase === 1 ? "campus" : phase === 2 ? "facultades" : "materias"}</button>}
          {phase > 0 && <button type="button" onClick={resetRanking}><RotateCcw size={16} aria-hidden="true" /> Ver todos los campus</button>}
        </div>}
      </div>
      {phase < 3 && !selectedKey && <div key={phase} className="dashboard-ranking-facet-row" data-phase={phase}>
        <span className="dashboard-ranking-facet-label">{phaseLabel}</span>
        <div className="dashboard-ranking-chip-viewport" data-fade-left={chipFade.left} data-fade-right={chipFade.right}>
          <div ref={chipRail} className="dashboard-ranking-chips" data-dragging={draggingChips} onPointerDown={startChipDrag} onPointerMove={moveChipDrag} onPointerUp={endChipDrag} onPointerCancel={endChipDrag} onClickCapture={stopDraggedChipClick} onScroll={() => {
            const rail = chipRail.current;
            if (rail) setChipFade({ left: rail.scrollLeft > 2, right: rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 2 });
          }}>
            {phaseOptions.map((option) => <button type="button" key={option.key} title={option.title} onClick={() => choosePhaseOption(option.key)}><span>{option.title}</span><ChevronRight size={14} aria-hidden="true" /></button>)}
          </div>
        </div>
        <AnimatePresence initial={false}>
          {showSearch && <motion.div key="ranking-search" className="dashboard-ranking-search-slot" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }} transition={{ duration: reduceMotion ? 0 : 0.2 }}>
            <RankingSearchField index={searchIndex} listId={searchListId} onSelect={selectSearchHit} />
          </motion.div>}
        </AnimatePresence>
      </div>}
    </div>
    <AnimatePresence mode="wait" initial={false}>
      {selectedKey ? <motion.div key={`profile:${selectedKey}`} className="dashboard-ranking-detail" ref={detailRef} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: reduceMotion ? 0 : 0.2 }}>
        <ProfessorExplorer key={selectedKey} professors={professors} reviews={reviews} signedIn selectedProfessorKey={selectedKey} publicProfile={selectedPublic} />
      </motion.div> : <motion.div key={`${campus}:${faculty}:${subject}`} className="dashboard-ranking-grid" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: reduceMotion ? 0 : 0.2 }}>
      {boards.map(({ key, title, entries, reviewedCount }) => <Card className="dashboard-ranking-card" key={key}>
        <div className="dashboard-ranking-card-header"><Typography type="h3">{title}</Typography><span aria-label={`${reviewedCount} docentes calificados`}>{reviewedCount}</span></div>
        <ScrollShadow className="dashboard-ranking-scroll" size={16}>
          {entries.length ? <ListBox aria-label={`Ranking de ${title}`} className="dashboard-ranking-list">
            {entries.map(({ professor, rating, count }, index) => {
              const previous = previousPositions[`${key}:${professor.key}`];
              const movement = !campus && previous && previous !== index + 1 && rating !== null ? previous - (index + 1) : 0;
              return <ListBox.Item id={`${key}-${professor.key}`} textValue={professor.name} key={professor.key} className="dashboard-ranking-row" data-selected={selectedKey === professor.key || undefined} onAction={() => selectProfessor(professor)}>
              <span className="dashboard-ranking-place" data-medal={index < 3 ? ["gold", "silver", "bronze"][index] : undefined}>{index + 1}</span>
              <Avatar size="sm"><Avatar.Image src={defaultAvatarFor(professor.name)} alt="" /><Avatar.Fallback>{professor.name.slice(0, 1)}</Avatar.Fallback></Avatar>
              <span className="dashboard-ranking-name">{professor.name}<span className="dashboard-ranking-stars" aria-label={rating === null ? "Sin calificación" : `${rating.toFixed(1)} de 5, ${count} valoraciones${professor.key.startsWith("misprofesores:") ? " en MisProfesores" : " en UABC.app"}`}>{Array.from({ length: 5 }, (_, star) => <Star key={star} size={12} fill={rating !== null && star < Math.round(rating) ? "currentColor" : "none"} />)}{rating !== null && <small>{rating.toFixed(1)}</small>}</span></span>
              <span className="dashboard-ranking-movement" data-direction={movement > 0 ? "up" : movement < 0 ? "down" : undefined} aria-label={movement > 0 ? `Subió ${movement} puestos` : movement < 0 ? `Bajó ${-movement} puestos` : "Sin cambio registrado"}>{movement > 0 ? <><ArrowUp size={14} />{movement}</> : movement < 0 ? <><ArrowDown size={14} />{-movement}</> : "—"}</span>
            </ListBox.Item>;
            })}
          </ListBox> : <p className="dashboard-ranking-empty">Aún no hay valoraciones.{phase >= 1 && !facultyHasLocalTeachers ? " La cobertura de horarios locales es limitada." : ""}</p>}
        </ScrollShadow>
      </Card>)}
      {!boards.length && <p className="dashboard-ranking-empty">{phase >= 2
        ? (facultyHasLocalTeachers
          ? "Aún no hay materias registradas para esta facultad."
          : "Aún no hay docentes con horario local en esta facultad.")
        : "Aún no hay valoraciones para esta selección."}</p>}
    </motion.div>}
    </AnimatePresence>
  </div>;
}
