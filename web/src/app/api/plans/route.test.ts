import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ currentAccount: async () => ({ id: "me" }) }));

describe("schedule feed sharing", () => {
  it("keeps new schedules private until shared and lets edits remove the post", { timeout: 15000 }, async () => {
    process.env.RUTA_DB_PATH = ":memory:";
    vi.resetModules();
    try {
      const { db } = await import("@/lib/platform");
      const { programs, coursesForCareer } = await import("@/lib/scheduler");
      const { POST } = await import("./route");
      const { GET, PUT } = await import("./[id]/route");
      const database = db();
      database.prepare("INSERT INTO users (id, name, email, password_hash, salt) VALUES ('me', 'Diane', 'diane@test.invalid', 'x', 'x')").run();
      const career = programs.find((name) => coursesForCareer(name).some((course) => course.bundles.length > 0));
      if (!career) throw new Error("No available career in test catalog");
      const bundle = coursesForCareer(career).flatMap((course) => course.bundles)[0];
      const payload = (shareToFeed: boolean) => ({ career, bundleIds: [bundle.id], shareToFeed });
      const request = (body: object) => new Request("http://localhost/api/plans", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const countPosts = () => (database.prepare("SELECT COUNT(*) AS total FROM feed_posts").get() as { total: number }).total;

      const saved = await POST(request(payload(false)));
      expect(saved.status).toBe(201);
      const { id } = await saved.json() as { id: string };
      expect(countPosts()).toBe(0);

      const context = { params: Promise.resolve({ id }) };
      const editRequest = (shareToFeed: boolean) => new Request(`http://localhost/api/plans/${id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload(shareToFeed)),
      });
      expect((await PUT(editRequest(true), context)).status).toBe(200);
      expect(countPosts()).toBe(1);
      const detail = await GET(new Request(`http://localhost/api/plans/${id}?format=json`), context);
      expect(((await detail.json()) as { plan: { shared: number } }).plan.shared).toBe(1);

      expect((await PUT(editRequest(false), context)).status).toBe(200);
      expect(countPosts()).toBe(0);
      expect((await POST(request(payload(true)))).status).toBe(201);
      expect(countPosts()).toBe(1);
      database.close();
    } finally {
      delete process.env.RUTA_DB_PATH;
      vi.resetModules();
    }
  });
});
