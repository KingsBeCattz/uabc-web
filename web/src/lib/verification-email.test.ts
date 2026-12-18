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
    expect(email.subject).toBe("Confirma tu correo en UABC.app");
    expect(email.html).toContain('src="https://uabc.app/uabc-app-logo-white.png"');
    expect(email.html).toContain('alt="UABC.app"');
    expect(email.html).toContain("Tu código de verificación");
    expect(email.text).toContain("Si no intentaste crear una cuenta");
  });

  it("rejects a code that could alter the markup", () => {
    expect(() => verificationEmail("<script>")).toThrow();
  });
});
