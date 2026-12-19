import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { professorKeys } from "@/lib/professors";
import { reviewTags } from "@/lib/review-tags";
import publicProfessors from "@/data/misprofesores-uabc-index.json";
import { XP } from "@/lib/levels";
import { awardAppXp } from "@/lib/levels-store";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para escribir una reseña." }, { status: 401 });
  let body: { teacher?: unknown; rating?: unknown; text?: unknown; tags?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Datos inválidos." }, { status: 400 }); }
  const teacher = typeof body.teacher === "string" ? body.teacher : "";
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const rating = body.rating;
  const tags = Array.isArray(body.tags) ? body.tags : [];
  const publicId = teacher.startsWith("misprofesores:") ? teacher.slice("misprofesores:".length) : "";
  const validTeacher = professorKeys.has(teacher) || (publicId && publicProfessors.some((professor) => professor.id === publicId));
  if (!validTeacher || !Number.isInteger(rating) || Number(rating) < 1 || Number(rating) > 5 || text.length < 20 || text.length > 1000 || tags.length > 4 || new Set(tags).size !== tags.length || tags.some((tag) => typeof tag !== "string" || !reviewTags.includes(tag as typeof reviewTags[number]))) {
    return NextResponse.json({ error: "Elige un profesor, una calificación y escribe entre 20 y 1000 caracteres." }, { status: 400 });
  }
  await db().prepare(`INSERT INTO reviews (id, teacher_key, user_id, rating, body, tags) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (teacher_key, user_id) DO UPDATE SET rating = excluded.rating, body = excluded.body, tags = excluded.tags, created_at = CURRENT_TIMESTAMP`)
    .run(randomUUID(), teacher, account.id, rating, text, JSON.stringify(tags));
  await awardAppXp(account.id, `review:${account.id}:${teacher}`, XP.review).catch((error) => console.error("Review XP award failed", error));
  return NextResponse.json({ ok: true });
}
