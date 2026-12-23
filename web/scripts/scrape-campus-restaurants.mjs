import { writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const hubs = [
  { id: "otay", campus: "Tijuana", area: "Mesa de Otay", lat: 32.5312, lng: -116.967, radius: 900 },
  { id: "valle", campus: "Tijuana", area: "Valle de las Palmas", lat: 32.4128, lng: -116.6758, radius: 2800 },
  { id: "tecate", campus: "Tijuana", area: "Tecate", lat: 32.5574, lng: -116.6318, radius: 1000 },
  { id: "mxl", campus: "Mexicali", area: "Unidad universitaria", lat: 32.6314, lng: -115.4448, radius: 1100 },
  { id: "ica", campus: "Mexicali", area: "Ejido Nuevo León", lat: 32.4085, lng: -115.1892, radius: 2800 },
  { id: "iicv", campus: "Mexicali", area: "Mexicali poniente", lat: 32.6258, lng: -115.4552, radius: 900 },
  { id: "morelos", campus: "Mexicali", area: "Ciudad Morelos", lat: 32.3765, lng: -115.0028, radius: 2800 },
  { id: "gv", campus: "Mexicali", area: "Guadalupe Victoria", lat: 32.2872, lng: -115.103, radius: 2800 },
  { id: "felipe", campus: "Mexicali", area: "San Felipe", lat: 31.0275, lng: -114.8386, radius: 1200 },
  { id: "sauzal", campus: "Ensenada", area: "El Sauzal", lat: 31.8698, lng: -116.6655, radius: 1100 },
  { id: "ens-centro", campus: "Ensenada", area: "Centro de Ensenada", lat: 31.8631, lng: -116.6024, radius: 900 },
  { id: "sq", campus: "Ensenada", area: "San Quintín", lat: 30.5564, lng: -115.9422, radius: 1400 },
];

const query = `[out:json][timeout:90];
(
${hubs.map((hub) => `  nwr["amenity"~"^(restaurant|fast_food|cafe|food_court|canteen)$"](around:${hub.radius},${hub.lat},${hub.lng});`).join("\n")}
);
out center tags;`;

function meters(aLat, aLng, bLat, bLng) {
  const toRad = (value) => value * Math.PI / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const lat1 = toRad(aLat);
  const lat2 = toRad(bLat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function cuisineLabel(tags) {
  const cuisine = String(tags.cuisine ?? "").split(";")[0].trim();
  if (!cuisine) return tags.amenity === "cafe" ? "Café" : tags.amenity === "fast_food" ? "Comida rápida" : "Restaurante";
  return cuisine.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function hoursLabel(value) {
  if (!value) return "Horario no publicado";
  return String(value).replace(/;\s*/g, " · ").slice(0, 80);
}

function ratingFrom(tags) {
  const raw = tags.stars ?? tags.rating ?? tags["rating:google"];
  const value = Number.parseFloat(String(raw ?? ""));
  return Number.isFinite(value) ? Math.round(value * 10) / 10 : 0;
}

function nearestHub(lat, lng) {
  return hubs.map((hub) => ({ hub, meters: meters(hub.lat, hub.lng, lat, lng) }))
    .sort((a, b) => a.meters - b.meters)[0];
}

const endpoints = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

async function fetchOverpass(data) {
  let lastError;
  for (const url of endpoints) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
          "user-agent": "UABC.app campus restaurants (https://uabc.app)",
          accept: "application/json",
        },
        body: new URLSearchParams({ data }),
      });
      if (!response.ok) throw new Error(`${url} ${response.status} ${await response.text()}`);
      return await response.json();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

const payload = await fetchOverpass(query);
const seen = new Set();
const restaurants = [];
for (const element of payload.elements ?? []) {
  const tags = element.tags ?? {};
  const name = String(tags.name ?? tags.brand ?? "").trim();
  if (!name) continue;
  const lat = element.lat ?? element.center?.lat;
  const lng = element.lon ?? element.center?.lon;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
  const key = `${name.toLowerCase()}|${lat.toFixed(5)}|${lng.toFixed(5)}`;
  if (seen.has(key)) continue;
  seen.add(key);
  const nearest = nearestHub(lat, lng);
  if (nearest.meters > nearest.hub.radius * 1.15) continue;
  restaurants.push({
    id: `osm-${element.type}-${element.id}`,
    osmId: `${element.type}/${element.id}`,
    name,
    campus: nearest.hub.campus,
    area: nearest.hub.area,
    amenity: tags.amenity ?? "restaurant",
    cuisine: cuisineLabel(tags),
    hours: hoursLabel(tags.opening_hours),
    rating: ratingFrom(tags),
    reviews: Number.parseInt(String(tags["rating:count"] ?? tags.reviews ?? "0"), 10) || 0,
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    website: tags.website ?? tags["contact:website"] ?? "",
    image: tags.image ?? tags.logo ?? "",
    wikidata: tags.wikidata ?? tags["brand:wikidata"] ?? "",
    wikipedia: tags.wikipedia ?? tags["brand:wikipedia"] ?? "",
    brand: tags.brand ?? "",
  });
}

restaurants.sort((a, b) => a.campus.localeCompare(b.campus, "es") || a.name.localeCompare(b.name, "es"));
const output = resolve(root, "src/data/campus-restaurants.osm.json");
writeFileSync(output, `${JSON.stringify({ source: "OpenStreetMap Overpass", scrapedAt: new Date().toISOString(), restaurants }, null, 2)}\n`);
console.log(`Wrote ${restaurants.length} restaurants to ${output}`);
