import { NextResponse } from "next/server";
import { currentAdminSession } from "@/lib/admin-auth";
import { createAdminRestaurant, deleteAdminRestaurant, listAdminRestaurants, restaurantFromRow } from "@/lib/admin-restaurants";
import { readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-body";

export const runtime = "nodejs";

export async function GET() {
  if (!await currentAdminSession()) {
    return NextResponse.json({ error: "Entra con tu código de autenticador." }, { status: 401 });
  }
  const rows = await listAdminRestaurants();
  return NextResponse.json({ places: rows.map(restaurantFromRow) }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  if (!await currentAdminSession()) {
    return NextResponse.json({ error: "Entra con tu código de autenticador." }, { status: 401 });
  }
  let body: Record<string, unknown>;
  try { body = await readBoundedJson(request, 16_384); }
  catch (error) {
    return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? error.message : "Datos inválidos." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 });
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const lat = typeof body.lat === "number" ? body.lat : Number(body.lat);
  const lng = typeof body.lng === "number" ? body.lng : Number(body.lng);
  if (name.length < 2 || name.length > 80) return NextResponse.json({ error: "Escribe el nombre del lugar." }, { status: 400 });
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 29 || lat > 33 || lng > -114 || lng < -118) {
    return NextResponse.json({ error: "Toca el mapa para dejar el pin en Baja California." }, { status: 400 });
  }
  const place = restaurantFromRow(await createAdminRestaurant({
    name,
    campus: typeof body.campus === "string" ? body.campus : "",
    area: typeof body.area === "string" ? body.area : "",
    hours: typeof body.hours === "string" ? body.hours : "",
    cuisine: typeof body.cuisine === "string" ? body.cuisine : "Restaurante",
    lat,
    lng,
    photo: typeof body.photo === "string" ? body.photo : "",
    logo: typeof body.logo === "string" ? body.logo : "",
  }));
  return NextResponse.json({ place });
}

export async function DELETE(request: Request) {
  if (!await currentAdminSession()) {
    return NextResponse.json({ error: "Entra con tu código de autenticador." }, { status: 401 });
  }
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!await deleteAdminRestaurant(id)) return NextResponse.json({ error: "No encontramos ese lugar." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
