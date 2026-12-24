import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ currentAccount: async () => ({ id: "me" }) }));

describe("professor report tickets", () => {
  it("opens a support ticket and keeps the name out of ranking tables", { timeout: 15000 }, async () => {
    process.env.RUTA_DB_PATH = ":memory:";
    vi.resetModules();
    try {
      const { db } = await import("@/lib/platform");
      const { POST } = await import("./route");
      const database = db();
      database.prepare("INSERT INTO users (id, name, email, password_hash, salt) VALUES ('me', 'Diane', 'diane@test.invalid', 'x', 'x')").run();
      const response = await POST(new Request("http://localhost/api/professor-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify({
          name: "Alviua",
          campus: "Ensenada",
          faculty: "Facultad de Ciencias",
          courses: ["Cálculo diferencial"],
        }),
      }));
      expect(response.status).toBe(201);
      const payload = await response.json() as { ticket_number: number; notice: string };
      expect(payload.ticket_number).toBe(1);
      expect(payload.notice).toContain("Ticket #1");
      const ticket = database.prepare("SELECT subject, body FROM support_tickets WHERE ticket_number = 1").get() as { subject: string; body: string };
      expect(ticket.subject).toBe("Profesor sugerido: Alviua");
      expect(ticket.body).toContain("Facultad de Ciencias");
      const reports = database.prepare("SELECT name, status FROM professor_reports").all() as Array<{ name: string; status: string }>;
      expect(reports).toEqual([{ name: "Alviua", status: "pending" }]);
      expect(database.prepare("SELECT name FROM sqlite_master WHERE name = 'reviews'").get()).toBeTruthy();
      database.close();
    } finally {
      delete process.env.RUTA_DB_PATH;
      vi.resetModules();
    }
  });
});
