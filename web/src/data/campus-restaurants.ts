import type { CampusCity, FacultySite } from "./faculty-sites";

export type CampusRestaurantDish = {
  id: string;
  name: string;
  price: string;
  note: string;
  photo: string;
};

export type CampusRestaurant = {
  id: string;
  name: string;
  campus: CampusCity;
  area: string;
  hours: string;
  rating: number;
  reviews: number;
  lat: number;
  lng: number;
  photo: string;
  logo: string;
  cuisine: string;
  dishes: CampusRestaurantDish[];
};

const PHOTO = {
  taco: "https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?auto=format&fit=crop&w=900&q=70",
  torta: "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=70",
  sushi: "https://images.unsplash.com/photo-1579871494447-9811cf80d66d?auto=format&fit=crop&w=900&q=70",
  soup: "https://images.unsplash.com/photo-1547592166-23acba624cb7?auto=format&fit=crop&w=900&q=70",
  coffee: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=70",
  seafood: "https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=900&q=70",
  pastry: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=70",
  burger: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=70",
  pizza: "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=900&q=70",
  chicken: "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=900&q=70",
  table: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=900&q=70",
};

export function bannerForCuisine(cuisine: string, amenity = "") {
  return photoFor(cuisine, amenity);
}

function photoFor(cuisine: string, amenity: string) {
  const key = `${cuisine} ${amenity}`.toLowerCase();
  if (/taco|mexican|taquer/.test(key)) return PHOTO.taco;
  if (/sushi|japanese|asian/.test(key)) return PHOTO.sushi;
  if (/cafe|coffee|cafeter/.test(key)) return PHOTO.coffee;
  if (/seafood|fish|marisco/.test(key)) return PHOTO.seafood;
  if (/burger|hamburger/.test(key)) return PHOTO.burger;
  if (/pizza/.test(key)) return PHOTO.pizza;
  if (/chicken|pollo/.test(key)) return PHOTO.chicken;
  if (/bakery|pastry|pan/.test(key)) return PHOTO.pastry;
  return PHOTO.table;
}

function folded(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function distanceMeters(from: { lat: number; lng: number }, to: { lat: number; lng: number }) {
  const toRad = (value: number) => value * Math.PI / 180;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function walkMinutesBetween(from: { lat: number; lng: number }, to: { lat: number; lng: number }) {
  return Math.max(1, Math.round(distanceMeters(from, to) / 80));
}

function isDuplicate(left: CampusRestaurant, right: { name: string; lat: number; lng: number }) {
  if (distanceMeters(left, right) > 220) return false;
  const a = folded(left.name);
  const b = folded(right.name);
  return a === b || a.includes(b) || b.includes(a);
}

export const campusRestaurants: CampusRestaurant[] = [];

const NEARBY_METERS = 1400;

export function mergeRestaurantCatalog(extra: CampusRestaurant[] = [], hidden: string[] = []) {
  const skip = new Set(hidden);
  const next = campusRestaurants.filter((place) => !skip.has(place.id));
  for (const place of extra) {
    if (skip.has(place.id) || next.some((item) => item.id === place.id || isDuplicate(item, place))) continue;
    next.push(place);
  }
  return next;
}

function ranked(site: FacultySite, places: CampusRestaurant[]) {
  return [...places].sort((left, right) => {
    if (right.rating !== left.rating) return right.rating - left.rating;
    return distanceMeters(site, left) - distanceMeters(site, right);
  });
}

export function nearbyRestaurants(site: FacultySite, extra: CampusRestaurant[] = [], hidden: string[] = []) {
  const catalog = mergeRestaurantCatalog(extra, hidden);
  const close = ranked(site, catalog.filter((place) => distanceMeters(site, place) <= NEARBY_METERS));
  if (close.length) return close;
  const wider = ranked(site, catalog.filter((place) => distanceMeters(site, place) <= 3000));
  if (wider.length) return wider;
  return ranked(site, catalog.filter((place) => place.campus === site.campus)).slice(0, 12);
}

export function bestRatedNearby(site: FacultySite): CampusRestaurant | undefined {
  const nearby = nearbyRestaurants(site);
  if (!nearby.length) return undefined;
  const rated = nearby.filter((place) => place.rating > 0);
  return (rated.length ? rated : nearby)[0];
}

export function priceBand(place: CampusRestaurant) {
  const prices = place.dishes.map((dish) => Number.parseInt(dish.price.replace(/\D/g, ""), 10)).filter((value) => value > 0);
  const average = prices.length ? prices.reduce((sum, value) => sum + value, 0) / prices.length : 0;
  const count = average === 0 ? 2 : average < 45 ? 1 : average < 90 ? 2 : 3;
  return "$".repeat(count);
}

export function priceBandFromSpends(spents: string[]) {
  const prices = spents.map((spent) => Number.parseInt(spent.replace(/\D/g, ""), 10)).filter((value) => value > 0);
  if (!prices.length) return "";
  const average = prices.reduce((sum, value) => sum + value, 0) / prices.length;
  return "$".repeat(average < 45 ? 1 : average < 90 ? 2 : 3);
}

export type RestaurantReview = {
  id: string;
  restaurantId: string;
  author: string;
  rating: number;
  text: string;
  spent: string;
  photo?: string;
  own?: boolean;
};

export function typicalSpend(place: CampusRestaurant) {
  const band = priceBand(place).length;
  return band === 1 ? 45 : band === 2 ? 90 : 140;
}

export function restaurantMapSrc(restaurant: CampusRestaurant) {
  const span = 0.012;
  const { lat, lng } = restaurant;
  const bbox = [lng - span, lat - span, lng + span, lat + span].join(",");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${encodeURIComponent(`${lat},${lng}`)}`;
}
