import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { allSupportTickets, db, supportTicketsFor } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const role = await db().prepare("SELECT role FROM users WHERE id = ?").get(account.id) as { role: string };
  return NextResponse.json({ tickets: role.role === "admin" ? await allSupportTickets() : await supportTicketsFor(account.id) }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const role = await db().prepare("SELECT role FROM users WHERE id = ?").get(account.id) as { role: string };
  if (role.role !== "admin") return NextResponse.json({ error: "No tienes permiso para cambiar tickets." }, { status: 403 });
  const input = await request.json().catch(() => null) as { id?: unknown; status?: unknown } | null;
  if (typeof input?.id !== "string" || !["open", "closed"].includes(String(input?.status))) return NextResponse.json({ error: "Ticket o estado inválido." }, { status: 400 });
  const result = await db().prepare("UPDATE support_tickets SET status = ? WHERE id = ?").run(input.status, input.id);
  if (!result.changes) return NextResponse.json({ error: "No encontramos el ticket." }, { status: 404 });
  return NextResponse.json({ ticket: await db().prepare("SELECT id, subject, body, status, created_at FROM support_tickets WHERE id = ?").get(input.id) });
}

export async function POST(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const input = await request.json().catch(() => null) as { subject?: unknown; body?: unknown } | null;
  const subject = typeof input?.subject === "string" ? input.subject.trim() : "";
  const body = typeof input?.body === "string" ? input.body.trim() : "";
  if (subject.length < 4 || subject.length > 100) return NextResponse.json({ error: "Escribe un asunto de 4 a 100 caracteres." }, { status: 400 });
  if (body.length < 10 || body.length > 2000) return NextResponse.json({ error: "Describe el problema con 10 a 2000 caracteres." }, { status: 400 });
  const id = randomUUID();
  await db().prepare("INSERT INTO support_tickets (id, user_id, subject, body) VALUES (?, ?, ?, ?)").run(id, account.id, subject, body);
  const ticket = await db().prepare("SELECT id, subject, body, status, created_at FROM support_tickets WHERE id = ? AND user_id = ?").get(id, account.id);
  return NextResponse.json({ ticket }, { status: 201 });
}
