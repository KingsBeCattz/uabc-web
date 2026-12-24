import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { allReviews } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const account = await currentAccount();
  if (!account) return new Response(null, { status: 401 });
  return NextResponse.json({ reviews: await allReviews() }, { headers: { "Cache-Control": "private, no-store" } });
}
