import { describe, expect, it } from "vitest";
import { verificationEmail } from "./verification-email";

describe("verification email", () => {
  it("includes the same code and expiry in both formats", () => {
    const email = verificationEmail("012345");
    expect(email.text).toContain("012345");
    expect(email.html).toContain("012345");
    expect(email.text).toContain("10 minutos");
    expect(email.html).toContain("10 minutos");
    expect(email.html).toContain('lang="es"');
  });

  it("rejects a code that could alter the markup", () => {
    expect(() => verificationEmail("<script>")).toThrow();
  });
});
