import { NextResponse } from "next/server";
import { listAdminRestaurants, listHiddenPlaces, restaurantFromRow } from "@/lib/admin-restaurants";

export const runtime = "nodejs";

export async function GET() {
  const [rows, hidden] = await Promise.all([listAdminRestaurants(), listHiddenPlaces()]);
  return NextResponse.json({
    places: rows.map(restaurantFromRow),
    hidden,
  }, { headers: { "Cache-Control": "public, max-age=30" } });
}
