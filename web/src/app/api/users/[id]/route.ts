import { NextResponse } from "next/server";
import { currentAccount, currentAccountWithRole, Role } from "@/lib/auth";
import { userXpSql } from "@/lib/levels";
import { db } from "@/lib/db";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string; }>; };

export async function GET(_request: Request, context: Context) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para ver perfiles." }, { status: 401 });
  const { id } = await context.params;
  const profile = await db().prepare(`SELECT id,
    COALESCE(NULLIF(trim(COALESCE(first_name, '') || ' ' || COALESCE(last_name, '')), ''), name) AS name,
    username AS handle, bio, website, role, favorite_color,
    (${userXpSql("users.id")}) AS xp,
    CASE WHEN avatar_data IS NOT NULL THEN 1 ELSE 0 END AS has_avatar,
    CASE WHEN banner_data IS NOT NULL THEN 1 ELSE 0 END AS has_banner,
    CASE WHEN show_campus = 1 THEN campus END AS campus,
    CASE WHEN show_faculty = 1 THEN faculty END AS faculty,
    CASE WHEN show_career = 1 THEN career END AS career
    FROM users WHERE id = ?`).get(id);
  if (!profile) return NextResponse.json({ error: "Perfil no encontrado." }, { status: 404 });
  return NextResponse.json({ profile }, { headers: { "Cache-Control": "private, no-store" } });
}

