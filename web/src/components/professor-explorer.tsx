"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, Search, Star, Users } from "lucide-react";
import { Avatar, Button, Card, Chip, Input, Typography } from "@heroui/react";
import { play } from "cuelume";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type ReviewRow } from "@/lib/db";
import type { Professor } from "@/lib/professors";
import { canonicalPublicProfessorKey } from "@/lib/public-professors";
import { canonicalReviewTag, parseReviewTags, reviewTags } from "@/lib/review-tags";
import { cleanProfessorCourses } from "@/lib/professor-courses";
import { defaultAvatarFor } from "@/lib/default-avatar";
import { profileFacultyLabels } from "@/lib/ranking-facets";

function initials(name: string) {
  return name.split(" ").slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function ratingOf(reviews: ReviewRow[]) {
  return reviews.length ? (reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length).toFixed(1) : null;
}

type PublicProfile = {
  name: string;
  catalog_key: string;
  campuses: string[];
  departments: string[];
  school_names?: string[];
  rating_10: number;
  rating_count: number;
  subjects: { name: string; mentions: number }[];
  tags: { name: string; count: number }[];
  average_grade_received: number | null;
  grade_count: number;
  profile_url: string;
};

function affiliationLine(profile: PublicProfile | undefined, careers: string[]) {
  if (careers.length) return careers.join(" · ");
  if (!profile) return "";
  const faculties = [...new Set(profile.campuses.flatMap((campus) => profileFacultyLabels(profile, campus)))]
    .map((faculty) => faculty.replace(/^(Facultad|Escuela|Instituto) de /i, ""));
  return [...profile.campuses, ...faculties].join(" · ");
}

function normalizedName(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
}

function tagKey(value: string) {
  return normalizedName(canonicalReviewTag(value));
}

export function ProfessorExplorer({ professors, reviews, signedIn, selectedProfessorKey, publicProfile }: { professors: Professor[]; reviews: ReviewRow[]; signedIn: boolean; selectedProfessorKey?: string; publicProfile?: PublicProfile }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedKey, setSelectedKey] = useState(professors[0]?.key ?? "");
  const [limit, setLimit] = useState(10);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [reviewStep, setReviewStep] = useState<0 | 1 | 2>(0);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    setRating(0); setText(""); setSelectedTags([]); setReviewStep(0); setFeedback("");
  }, [selectedProfessorKey]);
  const reviewsByTeacher = useMemo(() => {
    const grouped = new Map<string, ReviewRow[]>();
    const localKeys = new Map(professors.map((professor) => [normalizedName(professor.key), professor.key]));
    for (const review of reviews) {
      const key = review.teacher_key.startsWith("misprofesores:")
        ? canonicalPublicProfessorKey(review.teacher_key)
        : localKeys.get(normalizedName(review.teacher_key)) ?? review.teacher_key;
      grouped.set(key, [...(grouped.get(key) ?? []), review]);
    }
    return grouped;
  }, [reviews, professors]);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("es-MX");
    return professors.filter((professor) => !normalized || `${professor.name} ${professor.courses.join(" ")} ${professor.careers.join(" ")}`.toLocaleLowerCase("es-MX").includes(normalized));
  }, [professors, query]);
  const localForPublic = publicProfile ? professors.find((professor) => normalizedName(professor.key) === normalizedName(publicProfile.catalog_key)) : undefined;
  const selected = selectedProfessorKey
    ? localForPublic ?? professors.find((professor) => professor.key === selectedProfessorKey) ?? (publicProfile ? { key: selectedProfessorKey, name: publicProfile.name, careers: [], courses: publicProfile.subjects.map((subject) => subject.name), groups: 0 } : undefined)
    : filtered.find((professor) => professor.key === selectedKey) ?? filtered[0];
  const reviewTeacherKey = publicProfile && selectedProfessorKey ? selectedProfessorKey : selected?.key ?? "";
  const selectedReviews = selected ? [...new Map([...(reviewsByTeacher.get(selected.key) ?? []), ...(reviewsByTeacher.get(reviewTeacherKey) ?? [])].map((review) => [review.id, review])).values()].sort((a, b) => b.created_at.localeCompare(a.created_at)) : [];
  const displayedName = publicProfile?.name ?? selected?.name ?? "";
  const displayedCourses = cleanProfessorCourses([
    ...(publicProfile?.subjects ?? []),
    ...(selected?.courses ?? []).map((name) => ({ name })),
  ]);
  const displayedTags = new Map<string, string>();
  for (const review of selectedReviews) for (const tag of parseReviewTags(review.tags)) displayedTags.set(tagKey(tag), canonicalReviewTag(tag));
  for (const tag of publicProfile?.tags ?? []) if (!displayedTags.has(tagKey(tag.name))) displayedTags.set(tagKey(tag.name), canonicalReviewTag(tag.name));

  function toggleTag(tag: string) {
    setSelectedTags((current) => current.includes(tag) ? current.filter((item) => item !== tag) : current.length < 4 ? [...current, tag] : current);
  }

  async function submitReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || sending || reviewStep !== 2 || !rating || text.trim().length < 20) return;
    setSending(true);
    setFeedback("");
    try {
      const response = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ teacher: reviewTeacherKey, rating, text, tags: selectedTags }), signal: AbortSignal.timeout(15_000) });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error ?? "No se pudo guardar la reseña. Inténtalo de nuevo.");
      setText("");
      setRating(0);
      setSelectedTags([]);
      setReviewStep(0);
      setFeedback("Reseña guardada");
      window.dispatchEvent(new Event("uabc:xp-updated"));
      play("success", { theme: "bubble", emphasis: "subtle" });
      router.refresh();
    } catch (error) {
      setFeedback(error instanceof Error && error.name === "TimeoutError" ? "La respuesta tardó demasiado. Comprueba si la reseña apareció antes de volver a publicarla." : error instanceof Error ? error.message : "No se pudo guardar la reseña.");
      play("error", { theme: "bubble", emphasis: "subtle" });
    } finally { setSending(false); }
  }

  return <div className={`professor-explorer${selectedProfessorKey ? " professor-explorer-standalone" : ""}`}>
    {!selectedProfessorKey && <div className="professor-list-pane">
      <div className="professor-search"><Search size={17} aria-hidden="true" /><Input aria-label="Buscar profesores o materias" data-cuelume-type="" value={query} onChange={(event) => { setQuery(event.target.value); setLimit(10); }} placeholder="Buscar profesor o materia" /></div>
      <div className="professor-list" role="list" aria-label="Profesores encontrados">
        {filtered.slice(0, limit).map((professor) => {
          const count = reviewsByTeacher.get(professor.key)?.length ?? 0;
          return <button className={`professor-row ${selected?.key === professor.key ? "is-selected" : ""}`} type="button" role="listitem" data-cuelume-select="" key={professor.key} onClick={() => { setSelectedKey(professor.key); setFeedback(""); setRating(0); setText(""); setSelectedTags([]); setReviewStep(0); }}>
            <Avatar size="sm" className="professor-avatar" aria-hidden="true"><Avatar.Image src={defaultAvatarFor(professor.name)} alt="" /><Avatar.Fallback>{initials(professor.name)}</Avatar.Fallback></Avatar>
            <span className="professor-row-main"><strong>{professor.name}</strong><small>{professor.courses[0] ?? "Materia por confirmar"}</small></span>
            <span className="professor-row-rating">{count ? <><Star size={14} fill="currentColor" aria-hidden="true" />{ratingOf(reviewsByTeacher.get(professor.key) ?? [])}</> : "—"}</span>
          </button>;
        })}
        {!filtered.length && <p className="professor-empty">No encontramos profesores con esa búsqueda.</p>}
      </div>
      {filtered.length > limit && <Button variant="ghost" size="sm" className="professor-more" onPress={() => setLimit((value) => value + 10)}>Ver más profesores <ArrowRight size={15} /></Button>}
      <div className="professor-list-footer">{filtered.length} resultados</div>
    </div>}

    <Card className="professor-profile">
      {selected ? <>
        <div className="profile-top"><div className="profile-identity"><Avatar size="lg"><Avatar.Image src={defaultAvatarFor(displayedName)} alt="" /><Avatar.Fallback>{initials(displayedName)}</Avatar.Fallback></Avatar><div><Typography type="h3">{displayedName}</Typography><Typography type="body-sm" color="muted">{affiliationLine(publicProfile, selected.careers)}</Typography></div></div></div>
        <div className="profile-facts">
          {selected.groups > 0 && <div><Users size={17} aria-hidden="true" /><span><strong>{selected.groups}</strong> {selected.groups === 1 ? "grupo ofertado" : "grupos ofertados"}</span></div>}
          <div><BookOpen size={17} aria-hidden="true" /><span><strong>{displayedCourses.length}</strong> {displayedCourses.length === 1 ? "materia" : "materias"}</span></div>
          {publicProfile && <div><Star size={17} aria-hidden="true" /><span><strong>{publicProfile.rating_10.toFixed(1)}/10</strong> · {publicProfile.rating_count} valoraciones</span></div>}
          {publicProfile?.average_grade_received !== null && publicProfile?.average_grade_received !== undefined && <div><BookOpen size={17} aria-hidden="true" /><span>Promedio recibido <strong>{publicProfile.average_grade_received.toFixed(1)}/10</strong> · {publicProfile.grade_count} notas</span></div>}
          {!publicProfile && <div><Star size={17} aria-hidden="true" /><span><strong>{ratingOf(selectedReviews) ?? "—"}</strong> {selectedReviews.length ? `de 5 · ${selectedReviews.length} reseñas` : "sin reseñas"}</span></div>}
        </div>
        <div className="profile-subjects"><Typography type="body-sm" weight="semibold">Materias</Typography><div>{displayedCourses.map((course) => <Chip key={course} size="sm" variant="soft">{course}</Chip>)}</div></div>
        {displayedTags.size > 0 && <div className="profile-tags"><Typography type="body-sm" weight="semibold">Etiquetas</Typography><div>{[...displayedTags].slice(0, 12).map(([key, label]) => <Chip key={key} size="sm" variant="soft">{label}</Chip>)}</div></div>}
        <div className="profile-reviews"><div className="profile-review-heading"><Typography type="body-sm" weight="semibold">Reseñas de estudiantes</Typography><span>{selectedReviews.length}</span></div><div className="review-feed">{selectedReviews.length ? selectedReviews.map((review) => <article className="review-item" key={review.id}><div><strong>{review.author}</strong><span><Star size={13} fill="currentColor" aria-hidden="true" /> {review.rating}/5</span></div><p>{review.body}</p>{parseReviewTags(review.tags).length > 0 && <div className="review-item-tags">{parseReviewTags(review.tags).map((tag) => <Chip key={tag} size="sm" variant="soft">{tag}</Chip>)}</div>}</article>) : <p className="review-empty">Sé el primero en reseñar a este profesor.</p>}</div></div>
        {signedIn ? <form className="review-form" onSubmit={(event) => void submitReview(event)}>
          <div className="review-form-intro"><h4>Tu reseña</h4><p>Cuenta cómo fue tomar clase con este profesor.</p></div>
          <ol className="review-steps" aria-label="Progreso de tu reseña">{["Calificación", "Etiquetas", "Reseña"].map((label, index) => <li key={label} aria-current={reviewStep === index ? "step" : undefined} data-complete={reviewStep > index}><span>{index + 1}</span>{label}</li>)}</ol>
          <div className="review-step-frame"><AnimatePresence initial={false} mode="wait">
            {reviewStep === 0 ? <motion.div key="rating" className="review-form-field review-step-content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.28 }}><span className="review-form-label" id="review-rating-label">¿Cómo fueron sus clases?</span><p className="review-form-hint">Elige una calificación de 1 a 5 estrellas.</p><div className="review-rating-row"><div className="rating-picker" role="group" aria-labelledby="review-rating-label">{[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" data-cuelume-select="" aria-label={`${value} ${value === 1 ? "estrella" : "estrellas"}`} aria-pressed={rating === value} onClick={() => setRating(value)}><Star size={24} fill={value <= rating ? "currentColor" : "none"} /></button>)}</div><span aria-live="polite">{rating ? `${rating} de 5` : "Sin calificar"}</span></div></motion.div>
            : reviewStep === 1 ? <motion.div key="tags" className="review-form-field review-tag-picker review-step-content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.28 }}><span className="review-form-label">¿Qué lo describe? <small>{selectedTags.length}/4</small></span><p className="review-form-hint">Elige hasta cuatro etiquetas, o continúa sin elegir ninguna.</p><div>{reviewTags.map((tag) => <button className="review-tag-choice" type="button" key={tag} aria-pressed={selectedTags.includes(tag)} onClick={() => toggleTag(tag)}><Chip size="sm" variant="soft">{tag}</Chip></button>)}</div></motion.div>
            : <motion.div key="text" className="review-form-field review-step-content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.28 }}><label className="review-form-label" htmlFor="professor-review-text">¿Cómo fue tu experiencia?</label><p className="review-form-hint">Puedes hablar de sus explicaciones, tareas o forma de evaluar. Mínimo 20 caracteres.</p><textarea id="professor-review-text" value={text} onChange={(event) => setText(event.target.value)} data-cuelume-type="" placeholder="Por ejemplo: explica los temas con claridad y deja tareas cada semana…" minLength={20} maxLength={1000} required /></motion.div>}
          </AnimatePresence></div>
          <div className="review-form-bottom"><span aria-live="polite" role={feedback ? "alert" : undefined}>{feedback || (reviewStep === 2 ? `${text.length}/1000 caracteres` : `Paso ${reviewStep + 1} de 3`)}</span><div className="review-form-actions">{reviewStep > 0 && <Button variant="outline" type="button" onPress={() => setReviewStep(reviewStep === 2 ? 1 : 0)}>Volver</Button>}{reviewStep < 2 ? <Button variant="primary" type="button" isDisabled={reviewStep === 0 && !rating} onPress={() => setReviewStep(reviewStep === 0 ? 1 : 2)}>Continuar <ArrowRight size={16} aria-hidden="true" /></Button> : <Button variant="primary" type="submit" isDisabled={sending || !rating || text.trim().length < 20}>{sending ? "Guardando" : "Publicar reseña"}</Button>}</div></div>
        </form>
          : !signedIn ? <Link className="review-signin" href="/login?next=/"><span>¿Tomaste clase con este profesor?</span><strong>Inicia sesión para reseñar <ArrowRight size={15} /></strong></Link> : null}
      </> : <Typography type="body-sm">Busca un profesor para ver su perfil.</Typography>}
    </Card>
  </div>;
}
