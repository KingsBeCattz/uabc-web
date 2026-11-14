"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, Search, Star, Users } from "lucide-react";
import { Avatar, Button, Card, Chip, Input, Typography } from "@heroui/react";
import { play } from "cuelume";
import { type ReviewRow } from "@/lib/db";
import { type Professor } from "@/lib/professors";

function initials(name: string) {
  return name.split(" ").slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function ratingOf(reviews: ReviewRow[]) {
  return reviews.length ? (reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length).toFixed(1) : null;
}

export function ProfessorExplorer({ professors, reviews, signedIn, selectedProfessorKey }: { professors: Professor[]; reviews: ReviewRow[]; signedIn: boolean; selectedProfessorKey?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedKey, setSelectedKey] = useState(professors[0]?.key ?? "");
  const [limit, setLimit] = useState(10);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const reviewsByTeacher = useMemo(() => {
    const grouped = new Map<string, ReviewRow[]>();
    for (const review of reviews) grouped.set(review.teacher_key, [...(grouped.get(review.teacher_key) ?? []), review]);
    return grouped;
  }, [reviews]);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("es-MX");
    return professors.filter((professor) => !normalized || `${professor.name} ${professor.courses.join(" ")} ${professor.careers.join(" ")}`.toLocaleLowerCase("es-MX").includes(normalized));
  }, [professors, query]);
  const selected = selectedProfessorKey ? professors.find((professor) => professor.key === selectedProfessorKey) : filtered.find((professor) => professor.key === selectedKey) ?? filtered[0];
  const selectedReviews = selected ? reviewsByTeacher.get(selected.key) ?? [] : [];

  async function submitReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || sending) return;
    setSending(true);
    setFeedback("");
    try {
      const response = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ teacher: selected.key, rating, text }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "No se pudo guardar la reseña.");
      setText("");
      setRating(0);
      setFeedback("Reseña guardada");
      play("success", { theme: "bubble", emphasis: "subtle" });
      router.refresh();
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "No se pudo guardar la reseña.");
      play("error", { theme: "bubble", emphasis: "subtle" });
    } finally { setSending(false); }
  }

  return <div className={`professor-explorer${selectedProfessorKey ? " professor-explorer-standalone" : ""}`}>
    {!selectedProfessorKey && <div className="professor-list-pane">
      <div className="professor-search"><Search size={17} aria-hidden="true" /><Input aria-label="Buscar profesores o materias" data-cuelume-type="" value={query} onChange={(event) => { setQuery(event.target.value); setLimit(10); }} placeholder="Buscar profesor o materia" /></div>
      <div className="professor-list" role="list" aria-label="Profesores encontrados">
        {filtered.slice(0, limit).map((professor) => {
          const count = reviewsByTeacher.get(professor.key)?.length ?? 0;
          return <button className={`professor-row ${selected?.key === professor.key ? "is-selected" : ""}`} type="button" role="listitem" data-cuelume-select="" key={professor.key} onClick={() => { setSelectedKey(professor.key); setFeedback(""); setRating(0); setText(""); }}>
            <span className="professor-avatar" aria-hidden="true">{initials(professor.name)}</span>
            <span className="professor-row-main"><strong>{professor.name}</strong><small>{professor.courses[0] ?? "Materia por confirmar"}</small></span>
            <span className="professor-row-rating">{count ? <><Star size={14} fill="currentColor" aria-hidden="true" />{ratingOf(reviewsByTeacher.get(professor.key) ?? [])}</> : "—"}</span>
          </button>;
        })}
        {!filtered.length && <p className="professor-empty">No encontramos profesores con esa búsqueda.</p>}
      </div>
      {filtered.length > limit && <Button variant="ghost" size="sm" className="professor-more" onPress={() => setLimit((value) => value + 10)}>Ver más profesores <ArrowRight size={15} /></Button>}
      <div className="professor-list-footer">{filtered.length} resultados · La oferta es de 2024-2</div>
    </div>}

    <Card className="professor-profile">
      {selected ? <>
        <div className="profile-top"><div className="profile-identity"><Avatar size="lg"><Avatar.Fallback>{initials(selected.name)}</Avatar.Fallback></Avatar><div><Typography type="h3">{selected.name}</Typography><Typography type="body-sm" color="muted">{selected.careers.join(" · ")}</Typography></div></div><span className="profile-source">Oferta 2024-2</span></div>
        <div className="profile-facts"><div><Users size={17} aria-hidden="true" /><span><strong>{selected.groups}</strong> {selected.groups === 1 ? "grupo ofertado" : "grupos ofertados"}</span></div><div><BookOpen size={17} aria-hidden="true" /><span><strong>{selected.courses.length}</strong> {selected.courses.length === 1 ? "materia" : "materias"}</span></div><div><Star size={17} aria-hidden="true" /><span><strong>{ratingOf(selectedReviews) ?? "—"}</strong> {selectedReviews.length ? `de 5 · ${selectedReviews.length} reseñas` : "sin reseñas"}</span></div></div>
        <div className="profile-subjects"><Typography type="body-sm" weight="semibold">Materias</Typography><div>{selected.courses.slice(0, 6).map((course) => <Chip key={course} size="sm" variant="soft">{course}</Chip>)}</div></div>
        <div className="profile-reviews"><div className="profile-review-heading"><Typography type="body-sm" weight="semibold">Reseñas de estudiantes</Typography><span>{selectedReviews.length}</span></div><div className="review-feed">{selectedReviews.length ? selectedReviews.map((review) => <article className="review-item" key={review.id}><div><strong>{review.author}</strong><span><Star size={13} fill="currentColor" aria-hidden="true" /> {review.rating}/5</span></div><p>{review.body}</p></article>) : <p className="review-empty">Todavía no hay reseñas de este profesor. Puedes compartir la primera.</p>}</div></div>
        {signedIn ? <form className="review-form" onSubmit={(event) => void submitReview(event)}><label>Tu reseña</label><div className="rating-picker" aria-label="Calificación">{[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" data-cuelume-select="" aria-label={`${value} estrellas`} aria-pressed={rating === value} onClick={() => setRating(value)}><Star size={21} fill={value <= rating ? "currentColor" : "none"} /></button>)}</div><textarea value={text} onChange={(event) => setText(event.target.value)} data-cuelume-type="" placeholder="Cuenta cómo fue tu experiencia en clase" minLength={20} maxLength={1000} required /><div className="review-form-bottom"><span aria-live="polite">{feedback || "Una reseña por profesor; puedes actualizarla."}</span><Button variant="primary" type="submit" isDisabled={sending || !rating || text.trim().length < 20}>{sending ? "Guardando" : "Publicar reseña"}</Button></div></form>
          : <Link className="review-signin" href="/login?next=/"><span>¿Tomaste clase con este profesor?</span><strong>Inicia sesión para reseñar <ArrowRight size={15} /></strong></Link>}
      </> : <Typography type="body-sm">Busca un profesor para ver su perfil.</Typography>}
    </Card>
  </div>;
}
