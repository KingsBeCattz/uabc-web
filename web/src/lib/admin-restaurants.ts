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

const cities = new Set<CampusCity>(["Tijuana", "Mexicali", "Ensenada"]);

export function asCampusCity(value: string): CampusCity | null {
  return cities.has(value as CampusCity) ? value as CampusCity : null;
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

export function campusForPin(lat: number, lng: number) {
  return campusCityForPrecinct(nearestPrecinct(lat, lng));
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
}) {
  const campus = asCampusCity(input.campus ?? "") ?? campusForPin(input.lat, input.lng);
  const id = `admin-${randomUUID()}`;
  const photo = input.photo.trim() || bannerForCuisine(input.cuisine);
  await db().prepare(`INSERT INTO admin_restaurants (id, name, campus, area, hours, cuisine, lat, lng, photo, logo)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    id, input.name.trim(), campus, input.area.trim(), input.hours.trim(), input.cuisine.trim() || "Restaurante",
    input.lat, input.lng, photo, input.logo.trim(),
  );
  const row = await db().prepare(`SELECT id, name, campus, area, hours, cuisine, lat, lng, photo, logo, created_at
    FROM admin_restaurants WHERE id = ?`).get(id) as AdminRestaurantRow;
  return { ...row, campus };
}

export async function deleteAdminRestaurant(id: string) {
  if (!id.startsWith("admin-")) return false;
  const row = await db().prepare("SELECT id FROM admin_restaurants WHERE id = ?").get(id);
  if (!row) return false;
  await db().prepare("DELETE FROM admin_restaurants WHERE id = ?").run(id);
  return true;
}
