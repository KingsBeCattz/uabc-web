"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Clock, MapPin, Star, Utensils } from "lucide-react";
import { campusRestaurants, restaurantMapSrc, type CampusRestaurant } from "@/data/campus-restaurants";

function othersFor(selected: CampusRestaurant) {
  const sameCampus = campusRestaurants.filter((place) => place.campus === selected.campus && place.id !== selected.id);
  const otherCampus = campusRestaurants.filter((place) => place.campus !== selected.campus);
  return { sameCampus, otherCampus };
}

export function FoodSection() {
  const reduceMotion = useReducedMotion();
  const [selectedId, setSelectedId] = useState(campusRestaurants[0].id);
  const [dishId, setDishId] = useState<string | null>(null);
  const selected = campusRestaurants.find((place) => place.id === selectedId) ?? campusRestaurants[0];
  const dish = selected.dishes.find((item) => item.id === dishId) ?? null;
  const { sameCampus, otherCampus } = useMemo(() => othersFor(selected), [selected]);
  const duration = reduceMotion ? 0 : 0.2;

  function chooseRestaurant(id: string) {
    setSelectedId(id);
    setDishId(null);
  }

  return <div className="restaurants-view">
    <div className="restaurants-stage">
      <div className="restaurants-map" aria-hidden="true">
        <iframe title={`Mapa de ${selected.name}`} src={restaurantMapSrc(selected)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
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
            <div className="restaurants-bento-photo"><img src={selected.photo} alt="" /></div>
            <div className="restaurants-bento-copy">
              <p className="restaurants-bento-kicker">{selected.campus}</p>
              <h2>{selected.name}</h2>
            </div>
            <p className="restaurants-bento-kicker">Mejores platillos</p>
            <ul className="restaurants-dishes">
              {selected.dishes.map((item) => <li key={item.id}>
                <button type="button" onClick={() => setDishId(item.id)}>
                  <span>{item.name}</span>
                  <small>{item.price}</small>
                </button>
              </li>)}
            </ul>
          </motion.div>}
        </AnimatePresence>
      </article>
      <aside className="restaurants-facts" aria-label={`Datos de ${selected.name}`}>
        <p><MapPin size={16} strokeWidth={1.8} aria-hidden="true" /><span>{selected.area}</span></p>
        <p><Clock size={16} strokeWidth={1.8} aria-hidden="true" /><span>{selected.hours}</span></p>
        <p><Star size={16} strokeWidth={1.8} aria-hidden="true" /><span>{selected.rating.toFixed(1)} · {selected.reviews} reseñas</span></p>
        <p><Utensils size={16} strokeWidth={1.8} aria-hidden="true" /><span>{selected.walkMinutes} min a pie</span></p>
      </aside>
    </div>
    <section className="restaurants-rail" aria-label="Otros restaurantes">
      {sameCampus.length > 0 && <RestaurantRow title={`También en ${selected.campus}`} places={sameCampus} selectedId={selected.id} onSelect={chooseRestaurant} />}
      {otherCampus.length > 0 && <RestaurantRow title="Otros campus" places={otherCampus} selectedId={selected.id} onSelect={chooseRestaurant} />}
    </section>
  </div>;
}

function RestaurantRow({ title, places, selectedId, onSelect }: {
  title: string;
  places: CampusRestaurant[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return <div className="restaurants-row">
    <h3>{title}</h3>
    <div className="restaurants-row-track">
      {places.map((place) => <button type="button" key={place.id} className="restaurants-chip" data-selected={place.id === selectedId || undefined} onClick={() => onSelect(place.id)}>
        <img src={place.photo} alt="" />
        <span>
          <strong>{place.name}</strong>
          <small>{place.campus} · {place.rating.toFixed(1)}</small>
        </span>
      </button>)}
    </div>
  </div>;
}
