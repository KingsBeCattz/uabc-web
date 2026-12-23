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

function hostFrom(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function favicon(host) {
  if (!host || /(^|\.)(facebook|fb|instagram|twitter|x|tiktok|wa\.me|maps\.google)\./i.test(host)) return "";
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
}

function commonsFile(name) {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name)}?width=512`;
}

function wikipediaTitle(value) {
  const text = String(value ?? "");
  const split = text.includes(":") ? text.slice(text.indexOf(":") + 1) : text;
  return split.replace(/ /g, "_");
}

async function json(url) {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${url} ${response.status}`);
  return response.json();
}

function claimFile(entity, property) {
  const group = entity?.claims?.[property];
  const value = group?.[0]?.mainsnak?.datavalue?.value;
  return typeof value === "string" && value ? commonsFile(value) : "";
}

async function searchWikidata(term) {
  const payload = await json(`https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(term)}&language=es&uselang=es&type=item&limit=1&format=json`);
  return payload.search?.[0]?.id ?? "";
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function shouldSearch(place) {
  return !place.wikidata && Boolean(place.brand);
}

const osmWikidata = new Set(dump.restaurants.map((place) => place.wikidata).filter((id) => /^Q\d+$/.test(id)));
for (const place of dump.restaurants) {
  if (!shouldSearch(place)) continue;
  try {
    const id = await searchWikidata(place.brand || place.name);
    if (id) place.wikidata = id;
  } catch (error) {
    console.warn("search", place.name, error.message);
  }
  await sleep(80);
}

const ids = [...new Set(dump.restaurants.map((place) => place.wikidata).filter((id) => /^Q\d+$/.test(id)))];
const wikiLogos = new Map();
for (let index = 0; index < ids.length; index += 40) {
  const batch = ids.slice(index, index + 40).join("|");
  try {
    const payload = await json(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${batch}&props=claims&format=json`);
    for (const [id, entity] of Object.entries(payload.entities ?? {})) {
      const logo = claimFile(entity, "P154");
      const photo = osmWikidata.has(id) ? claimFile(entity, "P18") : "";
      wikiLogos.set(id, logo || photo);
    }
  } catch (error) {
    console.warn("wikidata", error.message);
  }
}

let resolved = 0;
for (const place of dump.restaurants) {
  let logo = "";
  if (place.image && /^https?:\/\//.test(place.image)) logo = place.image;
  else if (place.image && place.image.startsWith("File:")) logo = commonsFile(place.image.replace(/^File:/, ""));
  if (!logo && place.wikidata) logo = wikiLogos.get(place.wikidata) ?? "";
  if (!logo && place.wikipedia) {
    try {
      const title = wikipediaTitle(place.wikipedia);
      const lang = String(place.wikipedia).split(":")[0] || "es";
      const summary = await json(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
      logo = summary.thumbnail?.source ?? summary.originalimage?.source ?? "";
    } catch {
      logo = "";
    }
  }
  if (!logo) logo = favicon(hostFrom(place.website));
  place.logo = logo;
  if (logo) resolved += 1;
}

writeFileSync(path, `${JSON.stringify(dump, null, 2)}\n`);
console.log(`Resolved logos for ${resolved}/${dump.restaurants.length} restaurants`);
