"use client";

import { useEffect, useMemo, useState } from "react";
import { Avatar, Button, Card, Input, Label, ListBox, ScrollShadow, Select, Typography } from "@heroui/react";
import { defaultAvatarFor } from "@/lib/default-avatar";
import { ArrowDown, ArrowUp, Search, SlidersHorizontal, Star } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { academicOptions } from "@/lib/academic-offer";
import type { ReviewRow } from "@/lib/db";
import { canonicalProfessorKey, type Professor } from "@/lib/professors";
import { cleanProfessorCourses } from "@/lib/professor-courses";
import { ProfessorExplorer } from "@/components/professor-explorer";
import { publicProfessorIndex } from "@/lib/public-professors";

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

function matches(value: string, query: string) {
  return normalizedName(value).includes(normalizedName(query));
}

export function DashboardProfessorRanking({ professors, reviews }: { professors: Professor[]; reviews: ReviewRow[] }) {
  const [showFilters, setShowFilters] = useState(false);
  const [faculty, setFaculty] = useState("");
  const [career, setCareer] = useState("");
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [selectedKey, setSelectedKey] = useState("");
  const [previousPositions, setPreviousPositions] = useState<Record<string, number>>({});
  const faculties = useMemo(() => [...new Set(academicOptions.filter((option) => campuses.includes(option.campus as typeof campuses[number])).map((option) => option.faculty))].sort((a, b) => a.localeCompare(b, "es")), []);
  const careers = useMemo(() => [...new Set(academicOptions.filter((option) => !faculty || option.faculty === faculty).map((option) => option.career))].sort((a, b) => a.localeCompare(b, "es")), [faculty]);
  const candidates = useMemo(() => professors.filter((professor) => {
    if (career) return professor.careers.includes(career);
    if (faculty) return professor.careers.some((name) => careers.includes(name));
    return true;
  }), [professors, career, faculty, careers]);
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
      .filter(({ professor }) => candidates.includes(professor))
      .sort((a, b) => b.rating - a.rating || b.count - a.count || a.professor.name.localeCompare(b.professor.name, "es"));
    const external = publicProfessors.filter((entry) => entry.campuses.includes(campus) && entry.rating_count > 0)
      .filter((entry) => {
        const local = localByName.get(normalizedName(entry.catalog_key));
        if (career) return Boolean(local?.careers.includes(career));
        if (faculty) return entry.departments.some((department) => normalizedName(department).includes(normalizedName(faculty)) || normalizedName(faculty).includes(normalizedName(department))) || Boolean(local?.careers.some((name) => careers.includes(name)));
        return true;
      })
      .filter((entry) => !byProfessor.has(localByName.get(normalizedName(entry.catalog_key))?.key ?? ""))
      .sort((a, b) => ((b.rating_10 * b.rating_count + 35) / (b.rating_count + 5)) - ((a.rating_10 * a.rating_count + 35) / (a.rating_count + 5)) || b.rating_count - a.rating_count)
      .map((entry) => ({ professor: { key: entry.key, name: entry.name, careers: [], courses: entry.courses, groups: 0 }, rating: entry.rating, count: entry.rating_count }));
    const campusCareers = new Set(academicOptions.filter((option) => option.campus === campus).map((option) => option.career));
    const externalNames = new Set(publicProfessors.filter((entry) => entry.campuses.includes(campus) && entry.rating_count > 0).map((entry) => normalizedName(entry.catalog_key)));
    const unreviewed = candidates.filter((professor) => !byProfessor.has(professor.key) && !externalNames.has(normalizedName(professor.key)) && professor.careers.some((name) => campusCareers.has(name)))
      .sort((a, b) => b.groups - a.groups || a.name.localeCompare(b.name, "es"))
      .map((professor) => ({ professor, rating: null, count: 0 }));
    const ranked = [...reviewed, ...external].sort((a, b) => ((b.rating * b.count + 17.5) / (b.count + 5)) - ((a.rating * a.count + 17.5) / (a.count + 5)) || b.count - a.count);
    return { campus, entries: [...ranked, ...unreviewed].slice(0, 7), reviewedCount: ranked.length };
  }), [reviews, professorByKey, candidates, localByName, career, faculty, careers]);
  const currentPositions = useMemo(() => Object.fromEntries(leaders.flatMap(({ campus, entries }) => entries.map(({ professor }, index) => [`${campus}:${professor.key}`, index + 1]))), [leaders]);
  useEffect(() => {
    if (faculty || career) return;
    const saved = window.localStorage.getItem("uabc-professor-ranks");
    if (saved) { try { setPreviousPositions(JSON.parse(saved)); } catch { /* Old ranking snapshot is ignored. */ } }
    window.localStorage.setItem("uabc-professor-ranks", JSON.stringify(currentPositions));
  }, [currentPositions, faculty, career]);
  const suggestions = useMemo(() => query.trim() ? [...publicProfessors.map((entry) => ({ key: entry.key, name: entry.name, careers: [], courses: entry.courses, groups: 0 })), ...candidates.filter((professor) => !publicCatalogKeys.has(normalizedName(professor.key)))]
    .filter((professor) => matches(`${professor.name} ${professor.courses.join(" ")}`, query.trim())).slice(0, 8) : [], [candidates, query]);
  const selectedPublic = useMemo(() => publicProfessors.find((entry) => entry.key === selectedKey), [selectedKey]);

  function selectProfessor(professor: Professor) {
    setSelectedKey(professor.key);
    setQuery(professor.name);
    setFocused(false);
  }

  return <div className="dashboard-ranking">
    <div className="dashboard-ranking-heading">
      <Typography type="h2">Ranking por campus</Typography>
      <Button variant="outline" size="sm" onPress={() => setShowFilters((value) => !value)} aria-expanded={showFilters}><motion.span className="dashboard-ranking-filter-icon" animate={{ rotate: showFilters ? 90 : 0 }} transition={{ type: "spring", stiffness: 400, damping: 30 }}><SlidersHorizontal size={16} /></motion.span> Filtros</Button>
    </div>
    <AnimatePresence initial={false}>{showFilters && <motion.div className="dashboard-ranking-filters" initial={{ height: 0, opacity: 0, marginBottom: 0 }} animate={{ height: "auto", opacity: 1, marginBottom: 16 }} exit={{ height: 0, opacity: 0, marginBottom: 0 }} transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}>
      <div className="dashboard-ranking-filter-fields">
        <Select value={faculty || "all"} onChange={(value) => { setFaculty(value === "all" ? "" : String(value ?? "")); setCareer(""); setSelectedKey(""); }}><Label>Unidad académica</Label><Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger><Select.Popover><ListBox><ListBox.Item id="all" textValue="Todas">Todas</ListBox.Item>{faculties.map((value) => <ListBox.Item id={value} key={value} textValue={value}>{value}</ListBox.Item>)}</ListBox></Select.Popover></Select>
        <Select value={career || "all"} onChange={(value) => { setCareer(value === "all" ? "" : String(value ?? "")); setSelectedKey(""); }}><Label>Carrera</Label><Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger><Select.Popover><ListBox><ListBox.Item id="all" textValue="Todas">Todas</ListBox.Item>{careers.map((value) => <ListBox.Item id={value} key={value} textValue={value}>{value}</ListBox.Item>)}</ListBox></Select.Popover></Select>
        {(faculty || career) && <Button variant="ghost" size="sm" onPress={() => { setFaculty(""); setCareer(""); }}>Limpiar</Button>}
      </div>
    </motion.div>}</AnimatePresence>
    <div className="dashboard-ranking-grid">
      {leaders.map(({ campus, entries, reviewedCount }) => <Card className="dashboard-ranking-card" key={campus}>
        <div className="dashboard-ranking-card-header"><Typography type="h3">{campus}</Typography>{reviewedCount > 0 && <span aria-label={`${reviewedCount} docentes calificados`}>{reviewedCount}</span>}</div>
        <ScrollShadow className="dashboard-ranking-scroll" size={16}>
          {entries.length ? <ListBox aria-label={`Ranking de ${campus}`} className="dashboard-ranking-list">
            {entries.map(({ professor, rating, count }, index) => {
              const previous = previousPositions[`${campus}:${professor.key}`];
              const movement = !faculty && !career && previous && previous !== index + 1 && rating !== null ? previous - (index + 1) : 0;
              return <ListBox.Item id={`${campus}-${professor.key}`} textValue={professor.name} key={professor.key} className="dashboard-ranking-row" onAction={() => selectProfessor(professor)}>
              <span className="dashboard-ranking-place" data-medal={index < 3 ? ["gold", "silver", "bronze"][index] : undefined}>{index + 1}</span>
              <Avatar size="sm"><Avatar.Image src={defaultAvatarFor(professor.name)} alt="" /><Avatar.Fallback>{professor.name.slice(0, 1)}</Avatar.Fallback></Avatar>
              <span className="dashboard-ranking-name">{professor.name}<span className="dashboard-ranking-stars" aria-label={rating === null ? "Sin calificación" : `${rating.toFixed(1)} de 5, ${count} valoraciones${professor.key.startsWith("misprofesores:") ? " en MisProfesores" : " en UABC.app"}`}>{Array.from({ length: 5 }, (_, star) => <Star key={star} size={12} fill={rating !== null && star < Math.round(rating) ? "currentColor" : "none"} />)}{rating !== null && <small>{rating.toFixed(1)}</small>}</span></span>
              <span className="dashboard-ranking-movement" data-direction={movement > 0 ? "up" : movement < 0 ? "down" : undefined} aria-label={movement > 0 ? `Subió ${movement} puestos` : movement < 0 ? `Bajó ${-movement} puestos` : "Sin cambio registrado"}>{movement > 0 ? <><ArrowUp size={14} />{movement}</> : movement < 0 ? <><ArrowDown size={14} />{-movement}</> : "—"}</span>
            </ListBox.Item>;
            })}
          </ListBox> : <p className="dashboard-ranking-empty">Aún no hay reseñas de estudiantes de {campus}.</p>}
        </ScrollShadow>
      </Card>)}
    </div>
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
