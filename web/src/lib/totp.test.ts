import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, generateTotpSecret, groupedSecret, totpAt, verifyTotp } from "@/lib/totp";

describe("totp", () => {
  it("round-trips a secret and accepts the current code", () => {
    const secret = generateTotpSecret();
    expect(base32Encode(base32Decode(secret)).startsWith(secret.slice(0, 8))).toBe(true);
    const at = 1_700_000_000_000;
    const code = totpAt(secret, at);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotp(secret, code, at)).toBe(true);
    expect(verifyTotp(secret, code, at + 30_000)).toBe(true);
    expect(verifyTotp(secret, "000000", at)).toBe(false);
    expect(groupedSecret(secret).includes(" ")).toBe(true);
  });
});
