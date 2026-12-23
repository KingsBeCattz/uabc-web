import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const path = resolve(root, "src/data/campus-restaurants.osm.json");
const dump = JSON.parse(readFileSync(path, "utf8"));
const headers = {
  "user-agent": "UABC.app campus restaurants (https://uabc.app)",
  accept: "application/json",
};

function folded(value) {
  return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function tokens(name) {
  return folded(name).split(/[\s,/.-]+/).filter((word) => word.length > 2 && !/^(the|and|del|los|las|una|con|para)$/.test(word));
}

async function json(url) {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${url} ${response.status}`);
  return response.json();
}

async function commonsPhoto(name, city) {
  const search = await json(`https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srsearch=${encodeURIComponent(`${name} ${city}`)}&srlimit=5&format=json`);
  const hits = search.query?.search ?? [];
  const wanted = tokens(name);
  const hit = hits.find((item) => {
    const title = folded(item.title);
    return wanted.some((word) => title.includes(word));
  });
  if (!hit) return "";
  const info = await json(`https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(hit.title)}&prop=imageinfo&iiprop=url&iiurlwidth=640&format=json`);
  const page = Object.values(info.query?.pages ?? {})[0];
  return page?.imageinfo?.[0]?.thumburl || page?.imageinfo?.[0]?.url || "";
}

let found = 0;
for (const place of dump.restaurants) {
  if (place.photo || place.logo) continue;
  if (/^(cafeter[ií]a|restaurant[e]?)$/i.test(place.name.trim())) continue;
  try {
    const photo = await commonsPhoto(place.name, place.campus);
    if (photo) {
      place.photo = photo;
      found += 1;
    }
  } catch (error) {
    console.warn(place.name, error.message);
  }
  await new Promise((done) => setTimeout(done, 70));
}

writeFileSync(path, `${JSON.stringify(dump, null, 2)}\n`);
console.log(`Found photos for ${found} restaurants`);
