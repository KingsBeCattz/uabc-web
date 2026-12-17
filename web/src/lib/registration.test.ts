import { describe, expect, it, vi } from "vitest";

describe("registration verification attempts", () => {
  it("counts competing guesses atomically and stops at five", async () => {
    process.env.RUTA_DB_PATH = ":memory:";
    vi.resetModules();
    const { db } = await import("./db");
    const { issueRegistrationCode, verifyRegistrationCode } = await import("./registration");
    const email = "attempts@example.test";
    const code = await issueRegistrationCode(email);
    const wrong = code === "000000" ? "000001" : "000000";
    const attempts = await Promise.all(Array.from({ length: 10 }, () => verifyRegistrationCode(email, wrong)));
    expect(attempts.every(result => result === null)).toBe(true);
    expect(db().prepare("SELECT attempts FROM registration_codes WHERE email = ?").get(email)).toMatchObject({ attempts: 5 });
    expect(await verifyRegistrationCode(email, code)).toBeNull();
  });
});
