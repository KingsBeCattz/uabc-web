"use client";

import { useMemo, useState } from "react";
import { Avatar, Button, Card, Input, ListBox, ScrollShadow, Typography } from "@heroui/react";
import { Search, SlidersHorizontal, Star } from "lucide-react";
import { academicOptions } from "@/lib/academic-offer";
import type { ReviewRow } from "@/lib/db";
import type { Professor } from "@/lib/professors";
import { ProfessorExplorer } from "@/components/professor-explorer";

const campuses = ["Tijuana", "Mexicali", "Ensenada"] as const;

function matches(value: string, query: string) {
  return value.toLocaleLowerCase("es-MX").includes(query.toLocaleLowerCase("es-MX"));
}

export function DashboardProfessorRanking({ professors, reviews }: { professors: Professor[]; reviews: ReviewRow[] }) {
  const [showFilters, setShowFilters] = useState(false);
  const [faculty, setFaculty] = useState("");
  const [career, setCareer] = useState("");
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [selectedKey, setSelectedKey] = useState("");
  const faculties = useMemo(() => [...new Set(academicOptions.filter((option) => campuses.includes(option.campus as typeof campuses[number])).map((option) => option.faculty))].sort((a, b) => a.localeCompare(b, "es")), []);
  const careers = useMemo(() => [...new Set(academicOptions.filter((option) => !faculty || option.faculty === faculty).map((option) => option.career))].sort((a, b) => a.localeCompare(b, "es")), [faculty]);
  const candidates = useMemo(() => professors.filter((professor) => {
    if (career) return professor.careers.includes(career);
    if (faculty) return professor.careers.some((name) => careers.includes(name));
    return true;
  }), [professors, career, faculty, careers]);
  const professorByKey = useMemo(() => new Map(professors.map((professor) => [professor.key, professor])), [professors]);
  const leaders = useMemo(() => campuses.map((campus) => {
    const byProfessor = new Map<string, { sum: number; count: number }>();
    for (const review of reviews) {
      if (review.campus !== campus || !professorByKey.has(review.teacher_key)) continue;
      const current = byProfessor.get(review.teacher_key) ?? { sum: 0, count: 0 };
      current.sum += review.rating;
      current.count++;
      byProfessor.set(review.teacher_key, current);
    }
    const reviewed = [...byProfessor].map(([key, score]) => ({ professor: professorByKey.get(key)!, rating: score.sum / score.count, count: score.count }))
      .filter(({ professor }) => candidates.includes(professor))
      .sort((a, b) => b.rating - a.rating || b.count - a.count || a.professor.name.localeCompare(b.professor.name, "es"));
    const campusCareers = new Set(academicOptions.filter((option) => option.campus === campus).map((option) => option.career));
    const unreviewed = candidates.filter((professor) => !byProfessor.has(professor.key) && professor.careers.some((name) => campusCareers.has(name)))
      .sort((a, b) => b.groups - a.groups || a.name.localeCompare(b.name, "es"))
      .map((professor) => ({ professor, rating: null, count: 0 }));
    return { campus, entries: [...reviewed, ...unreviewed].slice(0, 7), reviewedCount: reviewed.length };
  }), [reviews, professorByKey, candidates]);
  const suggestions = useMemo(() => query.trim() ? candidates.filter((professor) => matches(`${professor.name} ${professor.courses.join(" ")}`, query.trim())).slice(0, 8) : [], [candidates, query]);

  function selectProfessor(professor: Professor) {
    setSelectedKey(professor.key);
    setQuery(professor.name);
    setFocused(false);
  }

  return <div className="dashboard-ranking">
    <div className="dashboard-ranking-heading">
      <Typography type="h2">Ranking por campus</Typography>
      <Button variant="outline" size="sm" onPress={() => setShowFilters((value) => !value)} aria-expanded={showFilters}><SlidersHorizontal size={16} /> Filtros</Button>
    </div>
    {showFilters && <div className="dashboard-ranking-filters">
      <label>Unidad académica<select value={faculty} onChange={(event) => { setFaculty(event.target.value); setCareer(""); setSelectedKey(""); }}><option value="">Todas</option>{faculties.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
      <label>Carrera<select value={career} onChange={(event) => { setCareer(event.target.value); setSelectedKey(""); }}><option value="">Todas</option>{careers.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
      {(faculty || career) && <Button variant="ghost" size="sm" onPress={() => { setFaculty(""); setCareer(""); }}>Limpiar filtros</Button>}
    </div>}
    <div className="dashboard-ranking-grid">
      {leaders.map(({ campus, entries, reviewedCount }) => <Card className="dashboard-ranking-card" key={campus}>
        <div className="dashboard-ranking-card-header"><Typography type="h3">{campus}</Typography><span>{reviewedCount ? `${reviewedCount} con reseñas` : "Por calificar"}</span></div>
        <ScrollShadow className="dashboard-ranking-scroll" size={16}>
          {entries.length ? <ListBox aria-label={`Ranking de ${campus}`} className="dashboard-ranking-list">
            {entries.map(({ professor, rating, count }, index) => <ListBox.Item id={`${campus}-${professor.key}`} textValue={professor.name} key={professor.key} className="dashboard-ranking-row" onAction={() => selectProfessor(professor)}>
              <span className="dashboard-ranking-place" data-medal={rating !== null && index < 3 ? ["gold", "silver", "bronze"][index] : undefined}>{rating === null ? "—" : index + 1}</span>
              <Avatar size="sm"><Avatar.Fallback>{professor.name.slice(0, 1)}</Avatar.Fallback></Avatar>
              <span className="dashboard-ranking-name">{professor.name}<small>{count ? `${count} ${count === 1 ? "reseña" : "reseñas"}` : "Sin reseñas"}</small></span>
              <span className="dashboard-ranking-score">{rating === null ? "—" : <><Star size={14} fill="currentColor" />{rating.toFixed(1)}</>}</span>
            </ListBox.Item>)}
          </ListBox> : <p className="dashboard-ranking-empty">Aún no hay reseñas de estudiantes de {campus}.</p>}
        </ScrollShadow>
      </Card>)}
    </div>
    <p className="dashboard-ranking-method">Las calificaciones vienen de estudiantes de cada campus. Sin reseñas, mostramos docentes de carreras disponibles allí; la oferta 2024-2 no confirma su sede.</p>
    <div className="dashboard-ranking-search-area">
      <Typography type="h3">Buscar profesor</Typography>
      <div className="dashboard-ranking-search"><Search size={18} aria-hidden="true" /><Input aria-label="Buscar profesor o materia" placeholder="Nombre del profesor o materia" value={query} onChange={(event) => { setQuery(event.target.value); setSelectedKey(""); }} onFocus={() => setFocused(true)} onBlur={() => window.setTimeout(() => setFocused(false), 150)} data-cuelume-type="" /></div>
      {focused && query.trim() && <div className="dashboard-ranking-suggestions" role="listbox" aria-label="Sugerencias de profesores">
        {suggestions.length ? suggestions.map((professor) => <button key={professor.key} type="button" role="option" aria-selected={false} onMouseDown={(event) => event.preventDefault()} onClick={() => selectProfessor(professor)}>{professor.name}<small>{professor.courses[0]}</small></button>) : <p>No encontramos profesores.</p>}
      </div>}
    </div>
    {selectedKey && <ProfessorExplorer key={selectedKey} professors={professors} reviews={reviews} signedIn selectedProfessorKey={selectedKey} />}
  </div>;
}
