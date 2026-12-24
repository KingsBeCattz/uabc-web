"use client";

import { useEffect, useMemo, useState } from "react";
import { Clock, MapPin, Star, Utensils } from "lucide-react";
import {
  bestRatedNearby,
  nearbyRestaurants,
  priceBand,
  sampleReviewsFor,
  typicalSpend,
  walkMinutesBetween,
  type CampusRestaurant,
  type RestaurantReview,
} from "@/data/campus-restaurants";
import { facultiesByCity, facultySiteKey, precinctForSite, resolveFacultySite } from "@/data/faculty-sites";
import { RestaurantsMap } from "@/components/restaurants-map";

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
  const [facultyKey, setFacultyKey] = useState(facultySiteKey(initialSite.campus, initialSite.faculty));
  const site = useMemo(() => {
    const split = facultyKey.indexOf("::");
    return resolveFacultySite(facultyKey.slice(0, split), facultyKey.slice(split + 2));
  }, [facultyKey]);
  const nearby = useMemo(() => nearbyRestaurants(site), [site]);
  const precinct = useMemo(() => precinctForSite(site), [site]);
  const [selectedId, setSelectedId] = useState(() => bestRatedNearby(initialSite).id);
  const selected = nearby.find((place) => place.id === selectedId) ?? nearby[0] ?? bestRatedNearby(site);
  const walkMinutes = walkMinutesBetween(site, selected);
  const band = priceBand(selected);
  const [ownReviews, setOwnReviews] = useState<RestaurantReview[]>([]);
  const [writing, setWriting] = useState(false);
  const [draftRating, setDraftRating] = useState(5);
  const [draftText, setDraftText] = useState("");
  const [draftSpent, setDraftSpent] = useState(() => String(typicalSpend(selected)));
  const reviews = useMemo(() => {
    const mine = ownReviews.filter((review) => review.restaurantId === selected.id);
    return [...mine, ...sampleReviewsFor(selected)];
  }, [ownReviews, selected]);

  useEffect(() => {
    setSelectedId(bestRatedNearby(site).id);
  }, [site]);

  useEffect(() => {
    setOwnReviews(readOwnReviews(viewerId));
  }, [viewerId]);

  useEffect(() => {
    setWriting(false);
    setDraftRating(5);
    setDraftText("");
    setDraftSpent(String(typicalSpend(selected)));
  }, [selected.id]);

  function chooseRestaurant(id: string) {
    setSelectedId(id);
  }

  function publishReview() {
    const text = draftText.trim();
    const spent = Number.parseInt(draftSpent, 10);
    if (text.length < 12 || !draftRating || !Number.isFinite(spent) || spent < 10) return;
    const review: RestaurantReview = {
      id: `${selected.id}-own-${Date.now()}`,
      restaurantId: selected.id,
      author: viewerName,
      rating: draftRating,
      text,
      spent: `$${spent}`,
      own: true,
    };
    const next = [review, ...ownReviews];
    setOwnReviews(next);
    writeOwnReviews(viewerId, next);
    setWriting(false);
    setDraftText("");
  }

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
          <img src={selected.photo} alt="" />
          <div className="restaurants-bento-logo">
            {selected.logo ? <img src={selected.logo} alt="" /> : <span>{selected.name.slice(0, 1)}</span>}
          </div>
        </div>
        <div className="restaurants-bento-bar">
          <p className="restaurants-bento-price"><span>$</span><strong>{band}</strong> precio aprox</p>
          <div className="restaurants-bento-copy">
            <h2>{selected.name}</h2>
            <p>{selected.cuisine}</p>
          </div>
          <p className="restaurants-bento-hours">{selected.hours}</p>
        </div>
        <div className="restaurants-reviews">
          <p className="restaurants-reviews-head">
            {selected.rating > 0
              ? <><Star size={14} strokeWidth={1.8} aria-hidden="true" /><span>{selected.rating.toFixed(1)} · {selected.reviews + ownReviews.filter((review) => review.restaurantId === selected.id).length} reseñas</span></>
              : <span>Reseñas de estudiantes</span>}
          </p>
          {writing ? <form className="restaurants-review-form" onSubmit={(event) => { event.preventDefault(); publishReview(); }}>
            <div className="rating-picker" role="group" aria-label="Calificación">
              {[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" aria-label={`${value} ${value === 1 ? "estrella" : "estrellas"}`} aria-pressed={draftRating === value} onClick={() => setDraftRating(value)}>
                <Star size={18} fill={value <= draftRating ? "currentColor" : "none"} />
              </button>)}
            </div>
            <label className="restaurants-review-spent">Gastaste aprox
              <span>$<input type="number" min={10} max={800} step={5} value={draftSpent} onChange={(event) => setDraftSpent(event.target.value)} /></span>
            </label>
            <textarea value={draftText} onChange={(event) => setDraftText(event.target.value)} minLength={12} maxLength={280} required placeholder="Cómo estuvo, qué pediste, si vale la pena entre clases" />
            <div className="restaurants-review-form-actions">
              <button type="button" onClick={() => setWriting(false)}>Cancelar</button>
              <button type="submit" disabled={draftText.trim().length < 12}>Publicar</button>
            </div>
          </form> : <>
            <ul className="restaurants-review-list">
              {reviews.map((review) => <li key={review.id}>
                <article className="restaurants-review">
                  <span className="restaurants-review-avatar" aria-hidden="true">{review.author.slice(0, 1)}</span>
                  <span>
                    <strong>{review.author}{review.own ? " · tú" : ""}</strong>
                    <small>{review.text}</small>
                  </span>
                  <em>
                    <StarRow rating={review.rating} />
                    <small>{review.spent}</small>
                  </em>
                </article>
              </li>)}
            </ul>
            <button type="button" className="restaurants-review-write" onClick={() => setWriting(true)}>Escribir reseña</button>
          </>}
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
        {nearby.map((place) => <li key={place.id}>
          <button type="button" className="restaurants-chip" data-selected={place.id === selected.id || undefined} onClick={() => chooseRestaurant(place.id)}>
            <RestaurantPhoto place={place} />
            <span>
              <strong>{place.name}</strong>
              <small>{place.cuisine} · {place.area}</small>
            </span>
            <em>{place.rating > 0 ? place.rating.toFixed(1) : "—"}</em>
          </button>
        </li>)}
      </ul>
    </section>
  </div>;
}
