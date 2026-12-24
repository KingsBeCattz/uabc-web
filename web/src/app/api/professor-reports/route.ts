import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { batch } from "@/lib/platform";
import { normalizeProfessorReport, professorReportTicket } from "@/lib/professor-reports";
import { nextTicketNumber, ticketPeerId } from "@/lib/support-tickets";

export const runtime = "nodejs";

function refuseCrossSite(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  return Boolean(site && site !== "same-origin" && site !== "none");
}

export async function POST(request: Request) {
  if (refuseCrossSite(request)) return NextResponse.json({ error: "Solicitud no permitida." }, { status: 403 });
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para sugerir un profesor." }, { status: 401 });
  const input = await request.json().catch(() => null);
  if (!input || typeof input !== "object") return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  const report = normalizeProfessorReport(input as Record<string, unknown>);
  if (!report) return NextResponse.json({ error: "Escribe el nombre, la facultad y al menos una materia." }, { status: 400 });

  const ticket = professorReportTicket(report);
  const reportId = randomUUID();
  const ticketId = randomUUID();
  const messageId = randomUUID();
  const ticketNumber = await nextTicketNumber();
  await batch([
    ["INSERT INTO support_tickets (id, user_id, ticket_number, subject, body) VALUES (?, ?, ?, ?, ?)", ticketId, account.id, ticketNumber, ticket.subject, ticket.body],
    ["INSERT INTO support_ticket_messages (id, ticket_id, sender_id, body) VALUES (?, ?, ?, ?)", messageId, ticketId, account.id, ticket.body],
    ["INSERT INTO support_ticket_reads (ticket_id, user_id, last_read_message_id) VALUES (?, ?, ?)", ticketId, account.id, messageId],
    ["INSERT INTO professor_reports (id, user_id, ticket_id, name, campus, faculty, courses) VALUES (?, ?, ?, ?, ?, ?, ?)", reportId, account.id, ticketId, report.name, report.campus, report.faculty, JSON.stringify(report.courses)],
  ]);

  return NextResponse.json({
    id: reportId,
    ticket_id: ticketId,
    ticket_number: ticketNumber,
    peer: ticketPeerId(ticketId),
    notice: `Ticket #${ticketNumber} abierto. El equipo lo revisa en Soporte.`,
  }, { status: 201 });
}
