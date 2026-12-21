import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { userXpSql } from "@/lib/levels";

export const runtime = "nodejs";

const handlePattern = /^[\w.-]{1,32}$/;
const profileQueryPattern = /^[\p{L}\p{N}._\- ]{1,48}$/u;

export async function GET(request: Request) {
  if (!await currentAccount()) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const query = params.get("q")?.trim() ?? "";
  const exact = params.get("exact") === "1";
  if (exact) {
    if (!handlePattern.test(query)) return NextResponse.json({ users: [] });
    const users = await db().prepare(`SELECT id, username AS handle, CASE WHEN avatar_data IS NOT NULL THEN id END AS avatar_id,
      COALESCE(NULLIF(trim(COALESCE(first_name,'') || ' ' || COALESCE(last_name,'')), ''), name) AS name,
      (${userXpSql("users.id")}) AS xp FROM users WHERE lower(username) = lower(?) LIMIT 1`).all(query);
    return NextResponse.json({ users }, { headers: { "Cache-Control": "private, no-store" } });
  }
  if (!profileQueryPattern.test(query)) return NextResponse.json({ users: [] });
  const escaped = query.replace(/[\\%_]/g, "\\$&");
  const prefix = `${escaped}%`;
  const contains = `%${escaped}%`;
  const users = await db().prepare(`SELECT id, username AS handle, CASE WHEN avatar_data IS NOT NULL THEN id END AS avatar_id,
    COALESCE(NULLIF(trim(COALESCE(first_name,'') || ' ' || COALESCE(last_name,'')), ''), name) AS name,
    (${userXpSql("users.id")}) AS xp
    FROM users
    WHERE username LIKE ? ESCAPE '\\'
       OR name LIKE ? ESCAPE '\\'
       OR trim(COALESCE(first_name,'') || ' ' || COALESCE(last_name,'')) LIKE ? ESCAPE '\\'
    ORDER BY
      CASE
        WHEN lower(username) LIKE lower(?) THEN 0
        WHEN lower(name) LIKE lower(?) THEN 1
        ELSE 2
      END,
      username
    LIMIT 8`).all(prefix, contains, contains, prefix, prefix);
  return NextResponse.json({ users }, { headers: { "Cache-Control": "private, no-store" } });
}
