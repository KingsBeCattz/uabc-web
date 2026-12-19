import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { userXpSql } from "@/lib/levels";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!await currentAccount()) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (!/^[\w.-]{1,32}$/.test(query)) return NextResponse.json({ users: [] });
  const users = await db().prepare(`SELECT id, username AS handle, CASE WHEN avatar_data IS NOT NULL THEN id END AS avatar_id,
    COALESCE(NULLIF(trim(COALESCE(first_name,'') || ' ' || COALESCE(last_name,'')), ''), name) AS name,
    (${userXpSql("users.id")}) AS xp FROM users WHERE username LIKE ? ESCAPE '\\' ORDER BY username LIMIT 6`)
    .all(query.replace(/[\\%_]/g, "\\$&") + "%");
  return NextResponse.json({ users }, { headers: { "Cache-Control": "private, no-store" } });
}
