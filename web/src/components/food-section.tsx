"use client";

import { useEffect, useMemo, useState } from "react";
import { Clock, MapPin, Star, Utensils } from "lucide-react";
import { bestRatedNearby, nearbyRestaurants, priceBand, walkMinutesBetween, type CampusRestaurant } from "@/data/campus-restaurants";
import { facultiesByCity, facultySiteKey, precinctForSite, resolveFacultySite } from "@/data/faculty-sites";
import { RestaurantsMap } from "@/components/restaurants-map";

function RestaurantPhoto({ place }: { place: CampusRestaurant }) {
  const fallback = place.photo;
  const [src, setSrc] = useState(place.logo || fallback);
  useEffect(() => {
    setSrc(place.logo || fallback);
  }, [place.logo, fallback]);
  const isLogo = Boolean(place.logo) && src === place.logo;
  return <img src={src} alt="" data-photo={isLogo ? "logo" : "dish"} onError={() => { if (src !== fallback) setSrc(fallback); }} />;
}

export function FoodSection({ campus, faculty }: { campus: string | null; faculty: string | null }) {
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

  useEffect(() => {
    setSelectedId(bestRatedNearby(site).id);
  }, [site]);

  function chooseRestaurant(id: string) {
    setSelectedId(id);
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
          <p className="restaurants-bento-price"><span>$</span><strong>{band}</strong><small>precio aprox</small></p>
          <p className="restaurants-bento-hours">{selected.hours}</p>
        </div>
        <div className="restaurants-bento-copy">
          <h2>{selected.name}</h2>
          <p>{selected.cuisine}</p>
        </div>
        <div className="restaurants-reviews">
          {selected.rating > 0
            ? <p><Star size={16} strokeWidth={1.8} aria-hidden="true" /><span>{selected.rating.toFixed(1)} · {selected.reviews} reseñas</span></p>
            : <p>Aún no hay reseñas</p>}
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
