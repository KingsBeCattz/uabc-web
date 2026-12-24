import { NextResponse } from "next/server";
import { listAdminRestaurants, restaurantFromRow } from "@/lib/admin-restaurants";

export const runtime = "nodejs";

export async function GET() {
  const rows = await listAdminRestaurants();
  return NextResponse.json({ places: rows.map(restaurantFromRow) }, { headers: { "Cache-Control": "public, max-age=30" } });
}
