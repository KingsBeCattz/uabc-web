"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Clock, MapPin, Star, Utensils } from "lucide-react";
import { bestRatedNearby, nearbyRestaurants, walkMinutesBetween, type CampusRestaurant } from "@/data/campus-restaurants";
import { facultiesByCity, facultySiteKey, precinctForSite, resolveFacultySite } from "@/data/faculty-sites";
import { RestaurantsMap } from "@/components/restaurants-map";

function RestaurantPhoto({ place, sizes }: { place: CampusRestaurant; sizes: "card" | "chip" }) {
  const fallback = place.photo;
  const [src, setSrc] = useState(place.logo || fallback);
  useEffect(() => {
    setSrc(place.logo || fallback);
  }, [place.logo, fallback]);
  const isLogo = Boolean(place.logo) && src === place.logo;
  return <img src={src} alt="" data-photo={isLogo ? "logo" : "dish"} data-size={sizes} onError={() => { if (src !== fallback) setSrc(fallback); }} />;
}

export function FoodSection({ campus, faculty }: { campus: string | null; faculty: string | null }) {
  const reduceMotion = useReducedMotion();
  const initialSite = resolveFacultySite(campus, faculty);
  const [facultyKey, setFacultyKey] = useState(facultySiteKey(initialSite.campus, initialSite.faculty));
  const site = useMemo(() => {
    const split = facultyKey.indexOf("::");
    return resolveFacultySite(facultyKey.slice(0, split), facultyKey.slice(split + 2));
  }, [facultyKey]);
  const nearby = useMemo(() => nearbyRestaurants(site), [site]);
  const precinct = useMemo(() => precinctForSite(site), [site]);
  const [selectedId, setSelectedId] = useState(() => bestRatedNearby(initialSite).id);
  const [dishId, setDishId] = useState<string | null>(null);
  const selected = nearby.find((place) => place.id === selectedId) ?? nearby[0] ?? bestRatedNearby(site);
  const dish = selected.dishes.find((item) => item.id === dishId) ?? null;
  const duration = reduceMotion ? 0 : 0.2;
  const walkMinutes = walkMinutesBetween(site, selected);

  useEffect(() => {
    setSelectedId(bestRatedNearby(site).id);
    setDishId(null);
  }, [site]);

  function chooseRestaurant(id: string) {
    setSelectedId(id);
    setDishId(null);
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
        <AnimatePresence mode="wait" initial={false}>
          {dish ? <motion.div key={`dish-${dish.id}`} className="restaurants-bento-body" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration }}>
            <button type="button" className="restaurants-bento-back" onClick={() => setDishId(null)}><ArrowLeft size={16} strokeWidth={1.8} aria-hidden="true" /> Platillos</button>
            <div className="restaurants-bento-photo"><img src={dish.photo} alt="" /></div>
            <div className="restaurants-bento-copy">
              <p className="restaurants-bento-kicker">{selected.name}</p>
              <h2>{dish.name}</h2>
              <p>{dish.note}</p>
              <strong>{dish.price}</strong>
            </div>
          </motion.div> : <motion.div key={`place-${selected.id}`} className="restaurants-bento-body" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration }}>
            <div className="restaurants-bento-photo" data-photo={selected.logo ? "logo" : "dish"}><RestaurantPhoto place={selected} sizes="card" /></div>
            <div className="restaurants-bento-copy">
              <p className="restaurants-bento-kicker">{selected.campus}</p>
              <h2>{selected.name}</h2>
            </div>
            {selected.dishes.length ? <>
              <p className="restaurants-bento-kicker">Mejores platillos</p>
              <ul className="restaurants-dishes">
                {selected.dishes.map((item) => <li key={item.id}>
                  <button type="button" onClick={() => setDishId(item.id)}>
                    <span>{item.name}</span>
                    <small>{item.price}</small>
                  </button>
                </li>)}
              </ul>
            </> : <p className="restaurants-bento-kicker">{selected.area}</p>}
          </motion.div>}
        </AnimatePresence>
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
          <p><Star size={16} strokeWidth={1.8} aria-hidden="true" /><span>{selected.rating > 0 ? `${selected.rating.toFixed(1)} · ${selected.reviews} reseñas` : "Sin calificación pública"}</span></p>
          <p><Utensils size={16} strokeWidth={1.8} aria-hidden="true" /><span>{walkMinutes} min a pie</span></p>
        </aside>
      </div>
    </div>
    <section className="restaurants-list" aria-label="Restaurantes cercanos">
      <h3>Cerca de {site.faculty}</h3>
      <ul>
        {nearby.map((place) => <li key={place.id}>
          <button type="button" className="restaurants-chip" data-selected={place.id === selected.id || undefined} onClick={() => chooseRestaurant(place.id)}>
            <RestaurantPhoto place={place} sizes="chip" />
            <span>
              <strong>{place.name}</strong>
              <small>{place.area}</small>
            </span>
            <em>{place.rating > 0 ? place.rating.toFixed(1) : "—"}</em>
          </button>
        </li>)}
      </ul>
    </section>
  </div>;
}
