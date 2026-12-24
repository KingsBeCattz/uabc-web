import { NextResponse } from "next/server";
import { adminHostGate, currentAdminSession } from "@/lib/admin-auth";
import { createAdminRestaurant, deleteAdminRestaurant, listAdminRestaurants, listHiddenPlaces, readPlaceImage, restaurantFromRow } from "@/lib/admin-restaurants";
import { readBoundedFormData, readBoundedJson, RequestBodyTooLargeError } from "@/lib/bounded-body";

export const runtime = "nodejs";

export async function GET() {
  const blocked = await adminHostGate();
  if (blocked) return blocked;
  if (!await currentAdminSession()) {
    return NextResponse.json({ error: "Entra con tu código de autenticador." }, { status: 401 });
  }
  const [rows, hidden] = await Promise.all([listAdminRestaurants(), listHiddenPlaces()]);
  return NextResponse.json({ places: rows.map(restaurantFromRow), hidden }, { headers: { "Cache-Control": "private, no-store" } });
}

async function fieldsFromRequest(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const form = await readBoundedFormData(request, 12_000_000);
    const photoEntry = form.get("photoFile");
    const logoEntry = form.get("logoFile");
    return {
      name: String(form.get("name") ?? ""),
      campus: String(form.get("campus") ?? ""),
      area: String(form.get("area") ?? ""),
      hours: String(form.get("hours") ?? ""),
      cuisine: String(form.get("cuisine") ?? ""),
      lat: Number(form.get("lat")),
      lng: Number(form.get("lng")),
      photo: String(form.get("photo") ?? ""),
      logo: String(form.get("logo") ?? ""),
      photoFile: photoEntry instanceof File ? await readPlaceImage(photoEntry) : null,
      logoFile: logoEntry instanceof File ? await readPlaceImage(logoEntry) : null,
    };
  }
  const body = await readBoundedJson(request, 16_384) as Record<string, unknown>;
  return {
    name: typeof body.name === "string" ? body.name : "",
    campus: typeof body.campus === "string" ? body.campus : "",
    area: typeof body.area === "string" ? body.area : "",
    hours: typeof body.hours === "string" ? body.hours : "",
    cuisine: typeof body.cuisine === "string" ? body.cuisine : "",
    lat: typeof body.lat === "number" ? body.lat : Number(body.lat),
    lng: typeof body.lng === "number" ? body.lng : Number(body.lng),
    photo: typeof body.photo === "string" ? body.photo : "",
    logo: typeof body.logo === "string" ? body.logo : "",
    photoFile: null,
    logoFile: null,
  };
}

export async function POST(request: Request) {
  const blocked = await adminHostGate();
  if (blocked) return blocked;
  if (!await currentAdminSession()) {
    return NextResponse.json({ error: "Entra con tu código de autenticador." }, { status: 401 });
  }
  let fields: Awaited<ReturnType<typeof fieldsFromRequest>>;
  try { fields = await fieldsFromRequest(request); }
  catch (error) {
    return NextResponse.json({ error: error instanceof RequestBodyTooLargeError || error instanceof Error ? error.message : "Datos inválidos." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 });
  }
  const name = fields.name.trim();
  if (name.length < 2 || name.length > 80) return NextResponse.json({ error: "El nombre necesita al menos 2 letras." }, { status: 400 });
  if (!Number.isFinite(fields.lat) || !Number.isFinite(fields.lng) || fields.lat < 29 || fields.lat > 33 || fields.lng > -114 || fields.lng < -118) {
    return NextResponse.json({ error: "Toca el mapa para dejar el pin en Baja California." }, { status: 400 });
  }
  const place = restaurantFromRow(await createAdminRestaurant({
    name,
    campus: fields.campus,
    area: fields.area,
    hours: fields.hours,
    cuisine: fields.cuisine || "Restaurante",
    lat: fields.lat,
    lng: fields.lng,
    photo: fields.photo,
    logo: fields.logo,
    photoFile: fields.photoFile,
    logoFile: fields.logoFile,
  }));
  return NextResponse.json({ place });
}

export async function DELETE(request: Request) {
  const blocked = await adminHostGate();
  if (blocked) return blocked;
  if (!await currentAdminSession()) {
    return NextResponse.json({ error: "Entra con tu código de autenticador." }, { status: 401 });
  }
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!await deleteAdminRestaurant(id)) return NextResponse.json({ error: "No encontramos ese lugar." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
