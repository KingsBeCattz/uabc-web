import { writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const hubs = [
  { id: "otay", label: "UABC Otay", lat: 32.5308, lng: -116.9672, radius: 700 },
  { id: "valle", label: "UABC Valle de las Palmas", lat: 32.4125, lng: -116.6756, radius: 600 },
  { id: "tecate", label: "UABC Tecate", lat: 32.5574, lng: -116.6318, radius: 400 },
  { id: "mxl", label: "UABC Mexicali", lat: 32.6314, lng: -115.4448, radius: 700 },
  { id: "ica", label: "UABC ICA", lat: 32.4085, lng: -115.1892, radius: 500 },
  { id: "iicv", label: "UABC Veterinaria", lat: 32.6258, lng: -115.4552, radius: 400 },
  { id: "morelos", label: "UABC Ciudad Morelos", lat: 32.3765, lng: -115.0028, radius: 400 },
  { id: "gv", label: "UABC Guadalupe Victoria", lat: 32.2872, lng: -115.103, radius: 400 },
  { id: "felipe", label: "UABC San Felipe", lat: 31.0275, lng: -114.8386, radius: 400 },
  { id: "sauzal", label: "UABC Ensenada", lat: 31.869, lng: -116.6658, radius: 800 },
  { id: "ens-centro", label: "UABC Artes Ensenada", lat: 31.8631, lng: -116.6024, radius: 300 },
  { id: "sq", label: "UABC San Quintín", lat: 30.5564, lng: -115.9422, radius: 500 },
];

const query = `[out:json][timeout:60];
(
${hubs.map((hub) => `  way["amenity"="university"](around:${hub.radius},${hub.lat},${hub.lng});
  way["landuse"="university"](around:${hub.radius},${hub.lat},${hub.lng});
  way["amenity"="college"](around:${hub.radius},${hub.lat},${hub.lng});
  relation["amenity"="university"](around:${hub.radius},${hub.lat},${hub.lng});`).join("\n")}
);
out tags geom;`;

const response = await fetch("https://overpass-api.de/api/interpreter", {
  method: "POST",
  headers: {
    "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
    "user-agent": "UABC.app campus outlines (https://uabc.app)",
    accept: "application/json",
  },
  body: new URLSearchParams({ data: query }),
});
if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);
const payload = await response.json();

function ringOf(element) {
  const geom = element.geometry ?? [];
  const ring = geom.map((point) => [Number(point.lon.toFixed(6)), Number(point.lat.toFixed(6))]);
  if (ring.length < 4) return null;
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) ring.push(first);
  return ring;
}

function area(ring) {
  let sum = 0;
  for (let index = 0; index < ring.length - 1; index += 1) {
    sum += ring[index][0] * ring[index + 1][1] - ring[index + 1][0] * ring[index][1];
  }
  return Math.abs(sum / 2);
}

function meters(aLat, aLng, bLat, bLng) {
  const toRad = (value) => value * Math.PI / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function centroid(ring) {
  let lat = 0;
  let lng = 0;
  const n = ring.length - 1;
  for (let index = 0; index < n; index += 1) {
    lng += ring[index][0];
    lat += ring[index][1];
  }
  return { lat: lat / n, lng: lng / n };
}

const candidates = [];
for (const element of payload.elements ?? []) {
  if (element.type !== "way") continue;
  const ring = ringOf(element);
  if (!ring) continue;
  const name = String(element.tags?.name ?? "");
  const center = centroid(ring);
  candidates.push({
    name,
    uabc: /uabc|aut[oó]noma de baja california/i.test(name),
    area: area(ring),
    ring,
    ...center,
  });
}

const outlines = {};
for (const hub of hubs) {
  const nearby = candidates
    .map((item) => ({ ...item, distance: meters(hub.lat, hub.lng, item.lat, item.lng) }))
    .filter((item) => item.distance < hub.radius)
    .sort((left, right) => Number(right.uabc) - Number(left.uabc) || right.area - left.area);
  const best = nearby[0];
  if (!best) {
    console.log("no outline", hub.id);
    continue;
  }
  outlines[hub.id] = {
    id: hub.id,
    label: hub.label,
    lat: Number(best.lat.toFixed(6)),
    lng: Number(best.lng.toFixed(6)),
    name: best.name,
    ring: best.ring,
  };
  console.log(hub.id, best.name, best.ring.length, "nodes");
}

writeFileSync(resolve(root, "src/data/campus-outlines.json"), `${JSON.stringify({ source: "OpenStreetMap Overpass", scrapedAt: new Date().toISOString(), outlines }, null, 2)}\n`);
console.log("wrote", Object.keys(outlines).length, "outlines");
