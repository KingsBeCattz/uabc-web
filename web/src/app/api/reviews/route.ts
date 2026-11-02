import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { professorKeys } from "@/lib/professors";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para escribir una reseña." }, { status: 401 });
  let body: { teacher?: unknown; rating?: unknown; text?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Datos inválidos." }, { status: 400 }); }
  const teacher = typeof body.teacher === "string" ? body.teacher : "";
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const rating = body.rating;
  if (!professorKeys.has(teacher) || !Number.isInteger(rating) || Number(rating) < 1 || Number(rating) > 5 || text.length < 20 || text.length > 1000) {
    return NextResponse.json({ error: "Elige un profesor, una calificación y escribe entre 20 y 1000 caracteres." }, { status: 400 });
  }
  db().prepare(`INSERT INTO reviews (id, teacher_key, user_id, rating, body) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (teacher_key, user_id) DO UPDATE SET rating = excluded.rating, body = excluded.body, created_at = CURRENT_TIMESTAMP`)
    .run(randomUUID(), teacher, account.id, rating, text);
  return NextResponse.json({ ok: true });
}
