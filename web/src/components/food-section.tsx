"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Clock, ImagePlus, MapPin, Star, Utensils, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { play } from "cuelume";
import {
  bestRatedNearby,
  nearbyRestaurants,
  priceBandFromSpends,
  typicalSpend,
  walkMinutesBetween,
  type CampusRestaurant,
  type RestaurantReview,
} from "@/data/campus-restaurants";
import { facultiesByCity, facultySiteKey, precinctForSite, resolveFacultySite } from "@/data/faculty-sites";
import { RestaurantsMap } from "@/components/restaurants-map";

const ease = [0.22, 1, 0.36, 1] as const;
const REVIEW_STEPS = ["Calificación", "Precio", "Reseña"] as const;
const emptyPlace: CampusRestaurant = {
  id: "", name: "", campus: "Mexicali", area: "", hours: "", rating: 0, reviews: 0,
  lat: 0, lng: 0, photo: "", logo: "", cuisine: "", dishes: [],
};

function reviewsKey(viewerId: string) {
  return `uabc-food-reviews:${viewerId}`;
}

function readOwnReviews(viewerId: string): RestaurantReview[] {
  if (!viewerId || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(reviewsKey(viewerId));
    const parsed = raw ? JSON.parse(raw) as RestaurantReview[] : [];
    return Array.isArray(parsed) ? parsed.filter((review) => review?.restaurantId && review.text) : [];
  } catch {
    return [];
  }
}

function writeOwnReviews(viewerId: string, reviews: RestaurantReview[]) {
  window.localStorage.setItem(reviewsKey(viewerId), JSON.stringify(reviews));
}

function persistReviews(viewerId: string, reviews: RestaurantReview[]) {
  try {
    writeOwnReviews(viewerId, reviews);
    return reviews;
  } catch {
    const compact = reviews.map((review) => ({ ...review, photo: undefined }));
    writeOwnReviews(viewerId, compact);
    return compact;
  }
}

function compressReviewPhoto(file: File) {
  return new Promise<string>((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(url);
      const max = 720;
      const scale = Math.min(1, max / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("canvas"));
        return;
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image"));
    };
    image.src = url;
  });
}

function RestaurantPhoto({ place }: { place: CampusRestaurant }) {
  const fallback = place.photo;
  const [src, setSrc] = useState(place.logo || fallback);
  useEffect(() => {
    setSrc(place.logo || fallback);
  }, [place.logo, fallback]);
  const isLogo = Boolean(place.logo) && src === place.logo;
  return <img src={src} alt="" data-photo={isLogo ? "logo" : "dish"} onError={() => { if (src !== fallback) setSrc(fallback); }} />;
}

function StarRow({ rating }: { rating: number }) {
  return <span className="restaurants-review-stars" aria-label={`${rating} de 5`}>
    {[1, 2, 3, 4, 5].map((value) => <Star key={value} size={12} strokeWidth={1.8} fill={value <= rating ? "currentColor" : "none"} aria-hidden="true" />)}
  </span>;
}

export function FoodSection({ campus, faculty, viewerId, viewerName }: { campus: string | null; faculty: string | null; viewerId: string; viewerName: string }) {
  const initialSite = resolveFacultySite(campus, faculty);
  const reduceMotion = useReducedMotion();
  const duration = reduceMotion ? 0 : 0.28;
  const [facultyKey, setFacultyKey] = useState(facultySiteKey(initialSite.campus, initialSite.faculty));
  const site = useMemo(() => {
    const split = facultyKey.indexOf("::");
    return resolveFacultySite(facultyKey.slice(0, split), facultyKey.slice(split + 2));
  }, [facultyKey]);
  const [extras, setExtras] = useState<CampusRestaurant[]>([]);
  const [hidden, setHidden] = useState<string[]>([]);
  const nearby = useMemo(() => nearbyRestaurants(site, extras, hidden), [site, extras, hidden]);
  const precinct = useMemo(() => precinctForSite(site), [site]);
  const [selectedId, setSelectedId] = useState(() => bestRatedNearby(initialSite)?.id ?? "");
  const selected = nearby.find((place) => place.id === selectedId) ?? nearby[0] ?? emptyPlace;
  const walkMinutes = walkMinutesBetween(site, selected);
  const spendChoices = useMemo(() => {
    const mid = typicalSpend(selected);
    return [...new Set([Math.max(20, mid - 30), mid, mid + 40])];
  }, [selected]);
  const [ownReviews, setOwnReviews] = useState<RestaurantReview[]>([]);
  const [writing, setWriting] = useState(false);
  const [reviewStep, setReviewStep] = useState<0 | 1 | 2>(0);
  const [draftRating, setDraftRating] = useState(0);
  const [draftText, setDraftText] = useState("");
  const [draftSpent, setDraftSpent] = useState(() => String(typicalSpend(selected)));
  const [draftPhoto, setDraftPhoto] = useState("");
  const reviews = useMemo(
    () => ownReviews.filter((review) => review.restaurantId === selected.id),
    [ownReviews, selected.id],
  );
  const reviewAverage = reviews.length
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
    : 0;
  const band = priceBandFromSpends(reviews.map((review) => review.spent));
  const ratingsByPlace = useMemo(() => {
    const groups = new Map<string, number[]>();
    for (const review of ownReviews) {
      const list = groups.get(review.restaurantId) ?? [];
      list.push(review.rating);
      groups.set(review.restaurantId, list);
    }
    const averages = new Map<string, number>();
    for (const [id, ratings] of groups) {
      averages.set(id, ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length);
    }
    return averages;
  }, [ownReviews]);

  useEffect(() => {
    setSelectedId(bestRatedNearby(site)?.id ?? "");
  }, [site]);

  useEffect(() => {
    setOwnReviews(readOwnReviews(viewerId));
  }, [viewerId]);

  useEffect(() => {
    void fetch("/api/restaurants")
      .then((response) => response.ok ? response.json() : { places: [] })
      .then((payload) => {
        setExtras(Array.isArray(payload.places) ? payload.places : []);
        setHidden(Array.isArray(payload.hidden) ? payload.hidden : []);
      })
      .catch(() => { setExtras([]); setHidden([]); });
  }, []);

  useEffect(() => {
    setWriting(false);
    setReviewStep(0);
    setDraftRating(0);
    setDraftText("");
    setDraftPhoto("");
    setDraftSpent(String(typicalSpend(selected)));
  }, [selected.id]);

  function chooseRestaurant(id: string) {
    setSelectedId(id);
  }

  function startReview() {
    setWriting(true);
    setReviewStep(0);
    setDraftRating(0);
    setDraftText("");
    setDraftPhoto("");
    setDraftSpent(String(typicalSpend(selected)));
  }

  async function attachReviewPhoto(file?: File) {
    if (!file || !file.type.startsWith("image/")) return;
    try {
      setDraftPhoto(await compressReviewPhoto(file));
    } catch {
      setDraftPhoto("");
    }
  }

  function publishReview() {
    const text = draftText.trim();
    const spent = Number.parseInt(draftSpent, 10);
    if (reviewStep !== 2 || text.length < 12 || !draftRating || !Number.isFinite(spent) || spent < 10) return;
    const review: RestaurantReview = {
      id: `${selected.id}-own-${Date.now()}`,
      restaurantId: selected.id,
      author: viewerName,
      rating: draftRating,
      text,
      spent: `$${spent}`,
      photo: draftPhoto || undefined,
      own: true,
    };
    const next = persistReviews(viewerId, [review, ...ownReviews]);
    setOwnReviews(next);
    setWriting(false);
    setReviewStep(0);
    setDraftRating(0);
    setDraftText("");
    setDraftPhoto("");
    play("success", { theme: "bubble", emphasis: "subtle" });
  }

  const fade = {
    initial: { opacity: 0, y: reduceMotion ? 0 : 8 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: reduceMotion ? 0 : -6 },
    transition: { duration, ease },
  };

  if (!nearby.length) return <div className="dashboard-ranking-empty">Aún no hay restaurantes registrados.</div>;

  return <div className="restaurants-view">
    <div className="restaurants-stage">
      <div className="restaurants-map" role="region" aria-label={`Mapa de ${site.faculty}`}>
        <RestaurantsMap
          precinct={precinct}
          places={nearby}
          selectedId={selected.id}
          onSelect={chooseRestaurant}
        />
      </div>
      <article className="restaurants-bento">
        <div className="restaurants-bento-hero">
          <AnimatePresence initial={false} mode="wait">
            <motion.img key={selected.photo} src={selected.photo} alt="" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration, ease }} />
          </AnimatePresence>
          <div className="restaurants-bento-logo">
            <AnimatePresence initial={false} mode="wait">
              <motion.span key={selected.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration, ease }}>
                {selected.logo ? <img src={selected.logo} alt="" /> : selected.name.slice(0, 1)}
              </motion.span>
            </AnimatePresence>
          </div>
        </div>
        <div className="restaurants-bento-bar">
          <p className="restaurants-bento-price">{band ? <><span>$</span><strong>{band}</strong> precio aprox</> : "precio aprox"}</p>
          <AnimatePresence initial={false} mode="wait">
            <motion.div key={selected.id} className="restaurants-bento-copy" initial={{ opacity: 0, y: reduceMotion ? 0 : 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration, ease }}>
              <h2>{selected.name}</h2>
              <p>{selected.cuisine}</p>
            </motion.div>
          </AnimatePresence>
          <p className="restaurants-bento-hours">{selected.hours}</p>
        </div>
        <div className="restaurants-reviews">
          {reviews.length > 0 && <p className="restaurants-reviews-head">
            <Star size={14} strokeWidth={1.8} aria-hidden="true" />
            <span>{reviewAverage.toFixed(1)} · {reviews.length} {reviews.length === 1 ? "reseña" : "reseñas"}</span>
          </p>}
          <AnimatePresence initial={false} mode="wait">
            {writing ? <motion.form key="form" className="restaurants-review-form" {...fade} onSubmit={(event) => { event.preventDefault(); publishReview(); }}>
              <ol className="review-steps" aria-label="Progreso de tu reseña">{REVIEW_STEPS.map((label, index) => <li key={label} aria-current={reviewStep === index ? "step" : undefined} data-complete={reviewStep > index}><span>{index + 1}</span>{label}</li>)}</ol>
              <div className="review-step-frame">
                <AnimatePresence initial={false} mode="wait">
                  {reviewStep === 0 ? <motion.div key="rating" className="review-form-field review-step-content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration }}>
                    <span className="review-form-label" id="food-review-rating-label">¿Cómo estuvo?</span>
                    <p className="review-form-hint">Elige una calificación de 1 a 5 estrellas.</p>
                    <div className="review-rating-row">
                      <div className="rating-picker" role="group" aria-labelledby="food-review-rating-label">
                        {[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" aria-label={`${value} ${value === 1 ? "estrella" : "estrellas"}`} aria-pressed={draftRating === value} onClick={() => setDraftRating(value)}>
                          <Star size={22} fill={value <= draftRating ? "currentColor" : "none"} />
                        </button>)}
                      </div>
                      <span aria-live="polite">{draftRating ? `${draftRating} de 5` : "Sin calificar"}</span>
                    </div>
                  </motion.div> : reviewStep === 1 ? <motion.div key="spent" className="review-form-field review-step-content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration }}>
                    <span className="review-form-label">¿Cuánto gastaste?</span>
                    <p className="review-form-hint">Pon el gasto aproximado de tu visita.</p>
                    <div className="restaurants-spend-choices">
                      {spendChoices.map((amount) => <button key={amount} type="button" aria-pressed={draftSpent === String(amount)} onClick={() => setDraftSpent(String(amount))}>${amount}</button>)}
                    </div>
                    <label className="restaurants-review-spent">Otro monto
                      <span>$<input type="number" min={10} max={800} step={5} value={draftSpent} onChange={(event) => setDraftSpent(event.target.value)} /></span>
                    </label>
                  </motion.div> : <motion.div key="text" className="review-form-field review-step-content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration }}>
                    <label className="review-form-label" htmlFor="food-review-text">¿Cómo fue tu experiencia?</label>
                    <p className="review-form-hint">Qué pediste y si vale la pena entre clases. Mínimo 12 caracteres.</p>
                    <textarea id="food-review-text" value={draftText} onChange={(event) => setDraftText(event.target.value)} minLength={12} maxLength={280} required placeholder="Por ejemplo: las burritas salen bien y no hay tanta fila" />
                    {draftPhoto ? <div className="restaurants-review-photo-preview">
                      <img src={draftPhoto} alt="" />
                      <button type="button" onClick={() => setDraftPhoto("")} aria-label="Quitar foto"><X size={14} strokeWidth={2} aria-hidden="true" /></button>
                    </div> : <label className="restaurants-review-photo">
                      <ImagePlus size={16} strokeWidth={1.8} aria-hidden="true" />
                      Agregar foto
                      <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Agregar foto a la reseña" onChange={(event) => { void attachReviewPhoto(event.target.files?.[0]); event.target.value = ""; }} />
                    </label>}
                  </motion.div>}
                </AnimatePresence>
              </div>
              <div className="review-form-bottom">
                <span aria-live="polite">{reviewStep === 2 ? `${draftText.length}/280 caracteres` : `Paso ${reviewStep + 1} de 3`}</span>
                <div className="restaurants-review-form-actions">
                  {reviewStep > 0 ? <button type="button" onClick={() => setReviewStep(reviewStep === 2 ? 1 : 0)}>Volver</button> : <button type="button" onClick={() => setWriting(false)}>Cancelar</button>}
                  {reviewStep < 2
                    ? <button type="button" disabled={reviewStep === 0 && !draftRating} onClick={() => setReviewStep(reviewStep === 0 ? 1 : 2)}>Continuar <ArrowRight size={16} aria-hidden="true" /></button>
                    : <button type="submit" disabled={!draftRating || draftText.trim().length < 12}>Publicar reseña</button>}
                </div>
              </div>
            </motion.form> : <motion.div key={`list-${selected.id}`} className="restaurants-review-feed" {...fade}>
              {reviews.length ? <>
                <ul className="restaurants-review-list">
                  <AnimatePresence initial={false}>
                    {reviews.map((review, index) => <motion.li key={review.id} initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduceMotion ? 0 : -6 }} transition={{ duration, delay: reduceMotion ? 0 : Math.min(index, 8) * 0.04, ease }}>
                      <article className="restaurants-review" data-photo={review.photo ? "" : undefined}>
                        <span className="restaurants-review-avatar" aria-hidden="true">{review.author.slice(0, 1)}</span>
                        <span>
                          <strong>{review.author}{review.own ? " · tú" : ""}</strong>
                          <small>{review.text}</small>
                        </span>
                        <em>
                          <StarRow rating={review.rating} />
                          <small>{review.spent}</small>
                        </em>
                        {review.photo ? <img className="restaurants-review-shot" src={review.photo} alt="" /> : null}
                      </article>
                    </motion.li>)}
                  </AnimatePresence>
                </ul>
                <button type="button" className="restaurants-review-write" onClick={startReview}>Escribir reseña</button>
              </> : <div className="restaurants-reviews-empty">
                <span className="restaurants-reviews-empty-icon"><Star size={22} strokeWidth={1.7} aria-hidden="true" /></span>
                <h3>Aún no hay reseñas</h3>
                <p>Sé el primero en contar cómo estuvo este lugar</p>
                <button type="button" className="restaurants-review-write" onClick={startReview}>Escribir reseña</button>
              </div>}
            </motion.div>}
          </AnimatePresence>
        </div>
      </article>
      <div className="restaurants-meta">
        <label className="restaurants-faculty">
          <span>Facultad</span>
          <select value={facultyKey} onChange={(event) => setFacultyKey(event.target.value)} aria-label="Facultad por ciudad">
            {facultiesByCity.map((group) => <optgroup key={group.campus} label={group.campus}>
              {group.faculties.map((item) => <option key={item.id} value={facultySiteKey(item.campus, item.faculty)}>{item.faculty}</option>)}
            </optgroup>)}
          </select>
        </label>
        <aside className="restaurants-facts" aria-label={`Datos de ${selected.name}`}>
          <p><MapPin size={16} strokeWidth={1.8} aria-hidden="true" /><span>{selected.area}</span></p>
          <p><Clock size={16} strokeWidth={1.8} aria-hidden="true" /><span>{selected.hours}</span></p>
          <p><Utensils size={16} strokeWidth={1.8} aria-hidden="true" /><span>{walkMinutes} min a pie</span></p>
        </aside>
      </div>
    </div>
    <section className="restaurants-list" aria-label="Restaurantes cercanos">
      <h3>Cerca de {site.faculty}</h3>
      <ul>
        <AnimatePresence initial={false}>
          {nearby.map((place, index) => <motion.li key={place.id} initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration, delay: reduceMotion ? 0 : Math.min(index, 10) * 0.04, ease }}>
            <button type="button" className="restaurants-chip" data-selected={place.id === selected.id || undefined} onClick={() => chooseRestaurant(place.id)}>
              <RestaurantPhoto place={place} />
              <span>
                <strong>{place.name}</strong>
                <small>{place.cuisine} · {place.area}</small>
              </span>
              <em>{ratingsByPlace.has(place.id) ? (ratingsByPlace.get(place.id) ?? 0).toFixed(1) : "—"}</em>
            </button>
          </motion.li>)}
        </AnimatePresence>
      </ul>
    </section>
  </div>;
}
