import osmDump from "./campus-restaurants.osm.json";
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

const featuredRestaurants: CampusRestaurant[] = [
  {
    id: "otay-pastor",
    name: "Tacos del Otay",
    campus: "Tijuana",
    area: "Mesa de Otay, frente a FCQI",
    hours: "8:00 – 18:00",
    rating: 4.7,
    reviews: 128,
    lat: 32.5312,
    lng: -116.9661,
    photo: PHOTO.taco,
    logo: "",
    cuisine: "Taquería",
    dishes: [
      { id: "adobada", name: "Taco de adobada", price: "$28", note: "Tortilla hecha al momento, piña y salsa de chile de árbol.", photo: PHOTO.taco },
      { id: "suadero", name: "Taco de suadero", price: "$26", note: "Carne suave, cebolla, cilantro y salsa verde.", photo: "https://images.unsplash.com/photo-1565299585323-38d6b0865b47?auto=format&fit=crop&w=900&q=70" },
      { id: "quesadilla", name: "Quesadilla de asada", price: "$42", note: "Queso Oaxaca y carne asada en tortilla de harina.", photo: "https://images.unsplash.com/photo-1618040996337-56970f201b95?auto=format&fit=crop&w=900&q=70" },
    ],
  },
  {
    id: "loncheria-u",
    name: "Lonchería La U",
    campus: "Tijuana",
    area: "Calzada Universidad",
    hours: "7:30 – 16:30",
    rating: 4.5,
    reviews: 86,
    lat: 32.5284,
    lng: -116.9694,
    photo: PHOTO.torta,
    logo: "",
    cuisine: "Lonchería",
    dishes: [
      { id: "torta-milanesa", name: "Torta de milanesa", price: "$78", note: "Bolillo crujiente, aguacate y pico de gallo.", photo: PHOTO.torta },
      { id: "caldo", name: "Caldo de res", price: "$85", note: "Con arroz, verdura y salsa de la casa.", photo: PHOTO.soup },
      { id: "jamaica", name: "Jamaica natural", price: "$22", note: "Agua del día, sin tanto azúcar.", photo: "https://images.unsplash.com/photo-1544145945-f9048c6c2006?auto=format&fit=crop&w=900&q=70" },
    ],
  },
  {
    id: "roll-otay",
    name: "Roll Otay",
    campus: "Tijuana",
    area: "Parque industrial, a una cuadra",
    hours: "11:00 – 21:00",
    rating: 4.4,
    reviews: 61,
    lat: 32.5336,
    lng: -116.9718,
    photo: PHOTO.sushi,
    logo: "",
    cuisine: "Sushi",
    dishes: [
      { id: "california", name: "California roll", price: "$92", note: "Aguacate, cangrejo y ajonjolí.", photo: PHOTO.sushi },
      { id: "spicy-tuna", name: "Spicy tuna", price: "$98", note: "Atún, sriracha y cebollín.", photo: "https://images.unsplash.com/photo-1617196034796-73dfa7b1fd56?auto=format&fit=crop&w=900&q=70" },
    ],
  },
  {
    id: "saras-mxl",
    name: "Restaurant Sara's",
    campus: "Mexicali",
    area: "Blvd. Benito Juárez, frente a FIM",
    hours: "8:00 – 19:30",
    rating: 0,
    reviews: 0,
    lat: 32.6312,
    lng: -115.4458,
    photo: "https://img1.wsimg.com/isteam/ip/cd36d441-116f-4231-a6c2-9bfd507cff38/WhatsApp%20Image%202023-02-10%20at%208.24.36%20PM.jpeg",
    logo: "https://www.google.com/s2/favicons?domain=saras.mx&sz=128",
    cuisine: "Comida casera",
    dishes: [],
  },
  {
    id: "burrito-cimarron",
    name: "El Burrito Cimarrón",
    campus: "Mexicali",
    area: "C. Normal, Residencias",
    hours: "lun–vie 8:00 – 15:00",
    rating: 0,
    reviews: 0,
    lat: 32.63059,
    lng: -115.44349,
    photo: PHOTO.torta,
    logo: "",
    cuisine: "Burritos",
    dishes: [],
  },
  {
    id: "little-caesars-juarez",
    name: "Little Caesars",
    campus: "Mexicali",
    area: "Blvd. Benito Juárez 2092",
    hours: "10:00 – 22:00",
    rating: 0,
    reviews: 0,
    lat: 32.628181,
    lng: -115.445318,
    photo: PHOTO.pizza,
    logo: "https://commons.wikimedia.org/wiki/Special:FilePath/Little_Caesars_wordmark.svg?width=256",
    cuisine: "Pizza",
    dishes: [],
  },
  {
    id: "villa-don-nacho",
    name: "Villa Don Nacho",
    campus: "Mexicali",
    area: "Blvd. Benito Juárez 2150",
    hours: "7:00 – 21:00",
    rating: 0,
    reviews: 0,
    lat: 32.63816,
    lng: -115.44907,
    photo: PHOTO.table,
    logo: "https://www.google.com/s2/favicons?domain=hotel-regis.com&sz=128",
    cuisine: "Mexicana",
    dishes: [],
  },
  {
    id: "casa-nona",
    name: "Casa Nona Desayunos",
    campus: "Mexicali",
    area: "Rafaela López de Rayón 307",
    hours: "mar–dom 8:00 – 14:00",
    rating: 0,
    reviews: 0,
    lat: 32.637102,
    lng: -115.447377,
    photo: PHOTO.pastry,
    logo: "",
    cuisine: "Desayunos",
    dishes: [],
  },
  {
    id: "la-terraza-steak",
    name: "La Terraza by Steak & Cheese",
    campus: "Mexicali",
    area: "Blvd. Benito Juárez 3350C",
    hours: "13:00 – 1:30",
    rating: 0,
    reviews: 0,
    lat: 32.636198,
    lng: -115.448404,
    photo: PHOTO.burger,
    logo: "",
    cuisine: "Hamburguesas",
    dishes: [],
  },
  {
    id: "kinzoku-izakaya",
    name: "Kinzoku Izakaya",
    campus: "Mexicali",
    area: "Blvd. Benito Juárez 1136A",
    hours: "15:00 – 23:00",
    rating: 0,
    reviews: 0,
    lat: 32.64047,
    lng: -115.44947,
    photo: PHOTO.sushi,
    logo: "",
    cuisine: "Japonesa",
    dishes: [],
  },
  {
    id: "b19-coffee",
    name: "B19 Coffee Bar",
    campus: "Mexicali",
    area: "Av. Juan Aldama 785",
    hours: "7:30 – 22:00",
    rating: 0,
    reviews: 0,
    lat: 32.633754,
    lng: -115.435017,
    photo: PHOTO.coffee,
    logo: "",
    cuisine: "Café",
    dishes: [],
  },
  {
    id: "sopes-dona-estela",
    name: "Sopes Doña Estela",
    campus: "Mexicali",
    area: "C. Río Mocorito 801",
    hours: "16:30 – 23:00",
    rating: 0,
    reviews: 0,
    lat: 32.636265,
    lng: -115.434407,
    photo: PHOTO.chicken,
    logo: "",
    cuisine: "Antojitos",
    dishes: [],
  },
  {
    id: "guadalajaras-mxl",
    name: "Guadalajaras Restaurant Mexicano",
    campus: "Mexicali",
    area: "C. María Herrera 402",
    hours: "10:00 – 19:30",
    rating: 0,
    reviews: 0,
    lat: 32.628984,
    lng: -115.445891,
    photo: PHOTO.table,
    logo: "",
    cuisine: "Mexicana",
    dishes: [],
  },
  {
    id: "curandero-del-mar",
    name: "Mariscos El Curandero del Mar",
    campus: "Mexicali",
    area: "Monte de Las Cruces 299-B",
    hours: "11:00 – 19:00",
    rating: 0,
    reviews: 0,
    lat: 32.6382,
    lng: -115.4462,
    photo: PHOTO.seafood,
    logo: "",
    cuisine: "Mariscos",
    dishes: [],
  },
  {
    id: "los-compadres-indep",
    name: "Mariscos Los Compadres",
    campus: "Mexicali",
    area: "Calz. Independencia 472",
    hours: "10:00 – 20:00",
    rating: 0,
    reviews: 0,
    lat: 32.638846,
    lng: -115.440337,
    photo: PHOTO.seafood,
    logo: "",
    cuisine: "Mariscos",
    dishes: [],
  },
  {
    id: "los-portales-lucerna",
    name: "Tíos Portales",
    campus: "Mexicali",
    area: "Blvd. Benito Juárez 2151",
    hours: "6:00 – 23:00",
    rating: 0,
    reviews: 0,
    lat: 32.6383,
    lng: -115.4486,
    photo: PHOTO.table,
    logo: "https://www.google.com/s2/favicons?domain=hoteleslucerna.com&sz=128",
    cuisine: "Desayunos",
    dishes: [],
  },
  {
    id: "dos-panes-montejano",
    name: "Dos Panes",
    campus: "Mexicali",
    area: "Calz. Francisco L. Montejano 1711",
    hours: "7:30 – 15:00",
    rating: 0,
    reviews: 0,
    lat: 32.634122,
    lng: -115.452258,
    photo: PHOTO.pastry,
    logo: "",
    cuisine: "Brunch",
    dishes: [],
  },
  {
    id: "sakura-mxl",
    name: "Sakura Restaurant Bar",
    campus: "Mexicali",
    area: "Lázaro Cárdenas y Montejano",
    hours: "11:00 – 23:00",
    rating: 0,
    reviews: 0,
    lat: 32.625076,
    lng: -115.451822,
    photo: PHOTO.sushi,
    logo: "https://www.google.com/s2/favicons?domain=sakurarestaurantbar.com&sz=128",
    cuisine: "Japonesa",
    dishes: [],
  },
  {
    id: "coffee-fim",
    name: "Café 105",
    campus: "Mexicali",
    area: "Pasillo de Ingeniería",
    hours: "7:00 – 17:00",
    rating: 0,
    reviews: 0,
    lat: 32.6304,
    lng: -115.4429,
    photo: PHOTO.coffee,
    logo: "",
    cuisine: "Café",
    dishes: [],
  },
  {
    id: "mariscos-ens",
    name: "Mariscos Ensenada Norte",
    campus: "Ensenada",
    area: "Cerca de FIAD",
    hours: "10:00 – 18:00",
    rating: 4.6,
    reviews: 97,
    lat: 31.8668,
    lng: -116.6079,
    photo: PHOTO.seafood,
    logo: "",
    cuisine: "Mariscos",
    dishes: [
      { id: "tostada-ceviche", name: "Tostada de ceviche", price: "$48", note: "Pescado del día, pepino y salsa negra.", photo: PHOTO.seafood },
      { id: "pescado", name: "Pescado empanizado", price: "$110", note: "Con arroz, ensalada y tortillas.", photo: "https://images.unsplash.com/photo-1535399831215-1c0c4c5dfad0?auto=format&fit=crop&w=900&q=70" },
    ],
  },
  {
    id: "artes-cafe",
    name: "Taller Café",
    campus: "Ensenada",
    area: "Facultad de Artes",
    hours: "8:30 – 16:00",
    rating: 4.2,
    reviews: 33,
    lat: 31.8631,
    lng: -116.6024,
    photo: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=900&q=70",
    logo: "",
    cuisine: "Café",
    dishes: [
      { id: "latte", name: "Latte de vainilla", price: "$45", note: "Leche entera o de avena.", photo: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=900&q=70" },
      { id: "brownie", name: "Brownie de cacao", price: "$38", note: "Hecho en el taller, sale tibio.", photo: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=900&q=70" },
    ],
  },
];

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

function realLogo(logo?: string) {
  return logo && !logo.startsWith("data:") ? logo : "";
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

const featuredWithLogos = featuredRestaurants.map((featured) => {
  const match = osmDump.restaurants.find((place) => isDuplicate(featured, place) && place.logo);
  return { ...featured, logo: realLogo(match?.logo) || realLogo(featured.logo), photo: match?.photo || featured.photo };
});

const scrapedRestaurants: CampusRestaurant[] = osmDump.restaurants.flatMap((place) => {
  if (featuredWithLogos.some((featured) => isDuplicate(featured, place))) return [];
  return [{
    id: place.id,
    name: place.name,
    campus: place.campus as CampusCity,
    area: place.area,
    hours: place.hours,
    rating: place.rating,
    reviews: place.reviews,
    lat: place.lat,
    lng: place.lng,
    photo: place.photo || photoFor(place.cuisine, place.amenity),
    logo: realLogo(place.logo),
    cuisine: place.cuisine || "Restaurante",
    dishes: [],
  }];
});

export const campusRestaurants: CampusRestaurant[] = [...featuredWithLogos, ...scrapedRestaurants];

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

export function bestRatedNearby(site: FacultySite) {
  const nearby = nearbyRestaurants(site);
  if (!nearby.length) return campusRestaurants[0];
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
