"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar, Card, Input, ListBox, ScrollShadow, Typography } from "@heroui/react";
import { defaultAvatarFor } from "@/lib/default-avatar";
import { ArrowDown, ArrowLeft, ArrowUp, RotateCcw, Search, Star } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { academicOptions } from "@/lib/academic-offer";
import type { ReviewRow } from "@/lib/db";
import { canonicalProfessorKey, type Professor } from "@/lib/professors";
import { cleanProfessorCourses } from "@/lib/professor-courses";
import { ProfessorExplorer } from "@/components/professor-explorer";
import { publicProfessorIndex } from "@/lib/public-professors";
import { facultyNamesForProfile, ratingScore } from "@/lib/ranking-facets";

const campuses = ["Tijuana", "Mexicali", "Ensenada"] as const;

function normalizedName(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
}

const publicProfessors = publicProfessorIndex.map((entry) => ({
  ...entry,
  key: `misprofesores:${entry.id}`,
  rating: entry.rating_10 / 2,
  courses: cleanProfessorCourses(entry.subjects),
}));
const publicCatalogKeys = new Set(publicProfessors.map((entry) => normalizedName(entry.catalog_key)));
type BoardEntry = { professor: Professor; rating: number | null; count: number };
type Board = { key: string; title: string; entries: BoardEntry[]; reviewedCount: number; score: number };
const asProfessor = (entry: typeof publicProfessors[number]): Professor => ({ key: entry.key, name: entry.name, careers: [], courses: entry.courses, groups: 0 });

function makeBoards(entries: typeof publicProfessors, labels: { key: string; title: string; includes: (entry: typeof publicProfessors[number]) => boolean }[]): Board[] {
  return labels.map(({ key, title, includes }) => {
    const all = entries.filter(includes).map((entry) => ({ professor: asProfessor(entry), rating: entry.rating, count: entry.rating_count }));
    all.sort((a, b) => ratingScore([b]) - ratingScore([a]) || b.count - a.count || a.professor.name.localeCompare(b.professor.name, "es"));
    return { key, title, entries: all.slice(0, 7), reviewedCount: all.length, score: ratingScore(all) };
  }).filter((board) => board.reviewedCount > 0).sort((a, b) => b.score - a.score || b.reviewedCount - a.reviewedCount || a.title.localeCompare(b.title, "es"));
}

function matches(value: string, query: string) {
  return normalizedName(value).includes(normalizedName(query));
}

export function DashboardProfessorRanking({ professors, reviews }: { professors: Professor[]; reviews: ReviewRow[] }) {
  const [campus, setCampus] = useState("");
  const [faculty, setFaculty] = useState("");
  const [subject, setSubject] = useState("");
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [selectedKey, setSelectedKey] = useState("");
  const chipRail = useRef<HTMLDivElement>(null);
  const [chipFade, setChipFade] = useState({ left: false, right: false });
  const [previousPositions, setPreviousPositions] = useState<Record<string, number>>({});
  const professorByKey = useMemo(() => new Map(professors.map((professor) => [professor.key, professor])), [professors]);
  const localByName = useMemo(() => new Map(professors.map((professor) => [normalizedName(professor.key), professor])), [professors]);
  const leaders = useMemo(() => campuses.map((campus) => {
    const byProfessor = new Map<string, { sum: number; count: number }>();
    for (const review of reviews) {
      const key = canonicalProfessorKey(review.teacher_key);
      if (review.campus !== campus || !professorByKey.has(key)) continue;
      const current = byProfessor.get(key) ?? { sum: 0, count: 0 };
      current.sum += review.rating;
      current.count++;
      byProfessor.set(key, current);
    }
    const reviewed = [...byProfessor].map(([key, score]) => ({ professor: professorByKey.get(key)!, rating: score.sum / score.count, count: score.count }))
      .sort((a, b) => b.rating - a.rating || b.count - a.count || a.professor.name.localeCompare(b.professor.name, "es"));
    const external = publicProfessors.filter((entry) => entry.campuses.includes(campus) && entry.rating_count > 0)
      .filter((entry) => !byProfessor.has(localByName.get(normalizedName(entry.catalog_key))?.key ?? ""))
      .sort((a, b) => ((b.rating_10 * b.rating_count + 35) / (b.rating_count + 5)) - ((a.rating_10 * a.rating_count + 35) / (a.rating_count + 5)) || b.rating_count - a.rating_count)
      .map((entry) => ({ professor: { key: entry.key, name: entry.name, careers: [], courses: entry.courses, groups: 0 }, rating: entry.rating, count: entry.rating_count }));
    const campusCareers = new Set(academicOptions.filter((option) => option.campus === campus).map((option) => option.career));
    const externalNames = new Set(publicProfessors.filter((entry) => entry.campuses.includes(campus) && entry.rating_count > 0).map((entry) => normalizedName(entry.catalog_key)));
    const unreviewed = professors.filter((professor) => !byProfessor.has(professor.key) && !externalNames.has(normalizedName(professor.key)) && professor.careers.some((name) => campusCareers.has(name)))
      .sort((a, b) => b.groups - a.groups || a.name.localeCompare(b.name, "es"))
      .map((professor) => ({ professor, rating: null, count: 0 }));
    const ranked = [...reviewed, ...external].sort((a, b) => ((b.rating * b.count + 17.5) / (b.count + 5)) - ((a.rating * a.count + 17.5) / (a.count + 5)) || b.count - a.count);
    return { campus, entries: [...ranked, ...unreviewed].slice(0, 7), reviewedCount: ranked.length };
  }), [reviews, professorByKey, localByName, professors]);
  const currentPositions = useMemo(() => Object.fromEntries(leaders.flatMap(({ campus, entries }) => entries.map(({ professor }, index) => [`${campus}:${professor.key}`, index + 1]))), [leaders]);
  useEffect(() => {
    const saved = window.localStorage.getItem("uabc-professor-ranks");
    if (saved) { try { setPreviousPositions(JSON.parse(saved)); } catch { /* Old ranking snapshot is ignored. */ } }
    window.localStorage.setItem("uabc-professor-ranks", JSON.stringify(currentPositions));
  }, [currentPositions]);
  const suggestions = useMemo(() => query.trim() ? [...publicProfessors.map((entry) => ({ key: entry.key, name: entry.name, careers: [], courses: entry.courses, groups: 0 })), ...professors.filter((professor) => !publicCatalogKeys.has(normalizedName(professor.key)))]
    .filter((professor) => matches(`${professor.name} ${professor.courses.join(" ")}`, query.trim())).slice(0, 8) : [], [professors, query]);
  const selectedPublic = useMemo(() => publicProfessors.find((entry) => entry.key === selectedKey), [selectedKey]);
  const campusProfiles = useMemo(() => publicProfessors.filter((entry) => campus && entry.campuses.includes(campus) && entry.rating_count > 0), [campus]);
  const facultyBoards = useMemo(() => makeBoards(campusProfiles, [...new Set(academicOptions.filter((option) => option.campus === campus).map((option) => option.faculty))].map((name) => ({
    key: name, title: name, includes: (entry: typeof publicProfessors[number]) => facultyNamesForProfile(entry.departments, campus).includes(name),
  }))), [campusProfiles, campus]);
  const facultyProfiles = useMemo(() => campusProfiles.filter((entry) => facultyNamesForProfile(entry.departments, campus).includes(faculty)), [campusProfiles, campus, faculty]);
  const subjectBoards = useMemo(() => {
    const names = new Map<string, string>();
    for (const entry of facultyProfiles) for (const course of entry.courses) {
      const key = normalizedName(course);
      if (key && !names.has(key)) names.set(key, course);
    }
    return makeBoards(facultyProfiles, [...names].map(([key, title]) => ({ key, title, includes: (entry: typeof publicProfessors[number]) => entry.courses.some((course) => normalizedName(course) === key) })));
  }, [facultyProfiles]);
  const boards: Board[] = !campus ? leaders.map(({ campus: name, entries, reviewedCount }) => ({ key: name, title: name, entries, reviewedCount, score: 0 }))
    : !faculty ? facultyBoards.slice(0, 3) : !subject ? subjectBoards.slice(0, 3) : subjectBoards.filter((board) => board.key === subject);
  const heading = !campus ? "Ranking por campus" : !faculty ? `Facultades en ${campus}` : !subject ? `Materias en ${faculty}` : subjectBoards.find((board) => board.key === subject)?.title ?? "Materia";
  const phase = !campus ? 0 : !faculty ? 1 : !subject ? 2 : 3;
  const phaseLabel = ["Campus", "Facultad", "Materia"][phase];
  const phaseOptions = phase === 0 ? campuses.map((name) => ({ key: name, title: name })) : phase === 1 ? facultyBoards : phase === 2 ? subjectBoards : [];

  useEffect(() => {
    const rail = chipRail.current;
    if (!rail) return;
    rail.scrollLeft = 0;
    const measure = () => setChipFade({ left: rail.scrollLeft > 2, right: rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 2 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    window.addEventListener("resize", measure);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, [phase, phaseOptions.length]);

  function choosePhaseOption(key: string) {
    if (phase === 0) { setCampus(key); setFaculty(""); setSubject(""); }
    if (phase === 1) { setFaculty(key); setSubject(""); }
    if (phase === 2) setSubject(key);
    setSelectedKey("");
  }

  function goBack() {
    if (phase === 3) setSubject("");
    else if (phase === 2) setFaculty("");
    else if (phase === 1) setCampus("");
    setSelectedKey("");
  }

  function resetRanking() {
    setCampus(""); setFaculty(""); setSubject(""); setSelectedKey("");
  }

  function selectProfessor(professor: Professor) {
    setSelectedKey(professor.key);
    setQuery(professor.name);
    setFocused(false);
  }

  return <div className="dashboard-ranking">
    <div className="dashboard-ranking-heading"><Typography type="h2">{heading}</Typography>{phase > 0 && <div className="dashboard-ranking-navigation">
      <button type="button" onClick={goBack}><ArrowLeft size={15} /> Volver</button>
      <button type="button" onClick={resetRanking}><RotateCcw size={15} /> Reiniciar</button>
    </div>}</div>
    <div className="dashboard-ranking-facets" aria-label="Explorar ranking">
      <div className="dashboard-ranking-path" aria-label="Selección actual">
        <span data-current={phase === 0}>Campus{campus && <strong>{campus}</strong>}</span><span aria-hidden="true">/</span>
        <span data-current={phase === 1}>Facultad{faculty && <strong>{faculty}</strong>}</span><span aria-hidden="true">/</span>
        <span data-current={phase >= 2}>Materia{subject && <strong>{subjectBoards.find((board) => board.key === subject)?.title}</strong>}</span>
      </div>
      {phase < 3 && <div key={phase} className="dashboard-ranking-facet-row" data-phase={phase}>
        <span className="dashboard-ranking-facet-label">{phaseLabel}</span>
        <div className="dashboard-ranking-chip-viewport" data-fade-left={chipFade.left} data-fade-right={chipFade.right}>
          <div ref={chipRail} className="dashboard-ranking-chips" onScroll={() => {
            const rail = chipRail.current;
            if (rail) setChipFade({ left: rail.scrollLeft > 2, right: rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 2 });
          }}>
            {phaseOptions.map((option) => <button type="button" key={option.key} title={option.title} onClick={() => choosePhaseOption(option.key)}>{option.title}</button>)}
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
              return <ListBox.Item id={`${key}-${professor.key}`} textValue={professor.name} key={professor.key} className="dashboard-ranking-row" onAction={() => selectProfessor(professor)}>
              <span className="dashboard-ranking-place" data-medal={index < 3 ? ["gold", "silver", "bronze"][index] : undefined}>{index + 1}</span>
              <Avatar size="sm"><Avatar.Image src={defaultAvatarFor(professor.name)} alt="" /><Avatar.Fallback>{professor.name.slice(0, 1)}</Avatar.Fallback></Avatar>
              <span className="dashboard-ranking-name">{professor.name}<span className="dashboard-ranking-stars" aria-label={rating === null ? "Sin calificación" : `${rating.toFixed(1)} de 5, ${count} valoraciones${professor.key.startsWith("misprofesores:") ? " en MisProfesores" : " en UABC.app"}`}>{Array.from({ length: 5 }, (_, star) => <Star key={star} size={12} fill={rating !== null && star < Math.round(rating) ? "currentColor" : "none"} />)}{rating !== null && <small>{rating.toFixed(1)}</small>}</span></span>
              <span className="dashboard-ranking-movement" data-direction={movement > 0 ? "up" : movement < 0 ? "down" : undefined} aria-label={movement > 0 ? `Subió ${movement} puestos` : movement < 0 ? `Bajó ${-movement} puestos` : "Sin cambio registrado"}>{movement > 0 ? <><ArrowUp size={14} />{movement}</> : movement < 0 ? <><ArrowDown size={14} />{-movement}</> : "—"}</span>
            </ListBox.Item>;
            })}
          </ListBox> : <p className="dashboard-ranking-empty">Aún no hay valoraciones.</p>}
        </ScrollShadow>
      </Card>)}
      {!boards.length && <p className="dashboard-ranking-empty">Aún no hay valoraciones para esta selección.</p>}
    </motion.div></AnimatePresence>
    <div className="dashboard-ranking-search-area">
      <Typography type="h3">Buscar profesor</Typography>
      <div className="dashboard-ranking-search"><Search size={18} aria-hidden="true" /><Input aria-label="Buscar profesor o materia" placeholder="Nombre del profesor o materia" value={query} onChange={(event) => { setQuery(event.target.value); setSelectedKey(""); }} onFocus={() => setFocused(true)} onBlur={() => window.setTimeout(() => setFocused(false), 150)} data-cuelume-type="" /></div>
      {focused && query.trim() && <div className="dashboard-ranking-suggestions" role="listbox" aria-label="Sugerencias de profesores">
        {suggestions.length ? suggestions.map((professor) => <button key={professor.key} type="button" role="option" aria-selected={false} onMouseDown={(event) => event.preventDefault()} onClick={() => selectProfessor(professor)}>{professor.name}<small>{professor.courses[0]}</small></button>) : <p>No encontramos profesores.</p>}
      </div>}
    </div>
    {selectedKey && <ProfessorExplorer key={selectedKey} professors={professors} reviews={reviews} signedIn selectedProfessorKey={selectedKey} publicProfile={selectedPublic} />}
  </div>;
}
