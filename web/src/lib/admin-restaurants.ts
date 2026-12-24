import { randomUUID } from "node:crypto";
import type { CampusCity } from "@/data/faculty-sites";
import { campusCityForPrecinct, nearestPrecinct } from "@/data/faculty-sites";
import { bannerForCuisine, type CampusRestaurant } from "@/data/campus-restaurants";
import { db } from "@/lib/db";

export type AdminRestaurantRow = {
  id: string;
  name: string;
  campus: CampusCity;
  area: string;
  hours: string;
  cuisine: string;
  lat: number;
  lng: number;
  photo: string;
  logo: string;
  created_at: string;
};

export type PlaceImageKind = "photo" | "logo";

const cities = new Set<CampusCity>(["Tijuana", "Mexicali", "Ensenada"]);
const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export function asCampusCity(value: string): CampusCity | null {
  return cities.has(value as CampusCity) ? value as CampusCity : null;
}

function fileUrl(id: string, kind: PlaceImageKind) {
  return `/api/restaurants/photo/${encodeURIComponent(id)}?kind=${kind}`;
}

export function restaurantFromRow(row: AdminRestaurantRow): CampusRestaurant {
  return {
    id: row.id,
    name: row.name,
    campus: row.campus,
    area: row.area,
    hours: row.hours || "Horario no publicado",
    rating: 0,
    reviews: 0,
    lat: row.lat,
    lng: row.lng,
    photo: row.photo || bannerForCuisine(row.cuisine),
    logo: row.logo,
    cuisine: row.cuisine || "Restaurante",
    dishes: [],
  };
}

export async function listAdminRestaurants() {
  const rows = await db().prepare(`SELECT id, name, campus, area, hours, cuisine, lat, lng, photo, logo, created_at
    FROM admin_restaurants ORDER BY created_at DESC`).all() as AdminRestaurantRow[];
  return rows.map((row) => ({ ...row, campus: asCampusCity(row.campus) ?? "Mexicali" }));
}

export async function listHiddenPlaces() {
  const rows = await db().prepare("SELECT id FROM admin_hidden_places").all() as { id: string }[];
  return rows.map((row) => row.id);
}

export function campusForPin(lat: number, lng: number) {
  return campusCityForPrecinct(nearestPrecinct(lat, lng));
}

function matchesImage(data: Buffer, mime: string) {
  if (mime === "image/jpeg") return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  if (mime === "image/png") return data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
}

export async function readPlaceImage(file: File | null) {
  if (!file || file.size < 1) return null;
  if (!imageTypes.has(file.type) || file.size > 5_000_000) {
    throw new Error("Usa JPG, PNG o WebP de hasta 5 MB.");
  }
  const data = Buffer.from(await file.arrayBuffer());
  if (!matchesImage(data, file.type)) throw new Error("El archivo no coincide con su formato.");
  return { mime: file.type, data };
}

export async function savePlaceFile(placeId: string, kind: PlaceImageKind, file: { mime: string; data: Buffer }) {
  await db().prepare(`INSERT INTO admin_place_files (place_id, kind, mime, data) VALUES (?, ?, ?, ?)
    ON CONFLICT(place_id, kind) DO UPDATE SET mime = excluded.mime, data = excluded.data`).run(placeId, kind, file.mime, file.data);
}

export async function readPlaceFile(placeId: string, kind: PlaceImageKind) {
  return await db().prepare("SELECT mime, data FROM admin_place_files WHERE place_id = ? AND kind = ?")
    .get(placeId, kind) as { mime: string; data: Buffer } | undefined;
}

export async function createAdminRestaurant(input: {
  name: string;
  campus?: string;
  area: string;
  hours: string;
  cuisine: string;
  lat: number;
  lng: number;
  photo: string;
  logo: string;
  photoFile?: { mime: string; data: Buffer } | null;
  logoFile?: { mime: string; data: Buffer } | null;
}) {
  const campus = asCampusCity(input.campus ?? "") ?? campusForPin(input.lat, input.lng);
  const id = `admin-${randomUUID()}`;
  if (input.photoFile) await savePlaceFile(id, "photo", input.photoFile);
  if (input.logoFile) await savePlaceFile(id, "logo", input.logoFile);
  const photo = input.photoFile ? fileUrl(id, "photo") : input.photo.trim() || bannerForCuisine(input.cuisine);
  const logo = input.logoFile ? fileUrl(id, "logo") : input.logo.trim();
  await db().prepare(`INSERT INTO admin_restaurants (id, name, campus, area, hours, cuisine, lat, lng, photo, logo)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    id, input.name.trim(), campus, input.area.trim(), input.hours.trim(), input.cuisine.trim() || "Restaurante",
    input.lat, input.lng, photo, logo,
  );
  const row = await db().prepare(`SELECT id, name, campus, area, hours, cuisine, lat, lng, photo, logo, created_at
    FROM admin_restaurants WHERE id = ?`).get(id) as AdminRestaurantRow;
  return { ...row, campus };
}

export async function hideCatalogPlace(id: string) {
  if (!id || id.startsWith("admin-")) return false;
  await db().prepare("INSERT OR IGNORE INTO admin_hidden_places (id) VALUES (?)").run(id);
  return true;
}

export async function deleteAdminRestaurant(id: string) {
  if (id.startsWith("admin-")) {
    const row = await db().prepare("SELECT id FROM admin_restaurants WHERE id = ?").get(id);
    if (!row) return false;
    await db().prepare("DELETE FROM admin_place_files WHERE place_id = ?").run(id);
    await db().prepare("DELETE FROM admin_restaurants WHERE id = ?").run(id);
    return true;
  }
  return hideCatalogPlace(id);
}
