import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const PERIOD = 30;
const DIGITS = 6;

export function generateTotpSecret() {
  return base32Encode(randomBytes(20));
}

export function base32Encode(bytes: Uint8Array) {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

export function base32Decode(secret: string) {
  const cleaned = secret.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of cleaned) {
    const index = ALPHABET.indexOf(char);
    if (index < 0) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function totpAt(secret: string, timeMs = Date.now()) {
  const counter = Math.floor(timeMs / 1000 / PERIOD);
  const payload = Buffer.alloc(8);
  payload.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  payload.writeUInt32BE(counter >>> 0, 4);
  const hmac = createHmac("sha1", base32Decode(secret)).update(payload).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const binary = ((hmac[offset] & 0x7f) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3];
  return String(binary % 10 ** DIGITS).padStart(DIGITS, "0");
}

export function verifyTotp(secret: string, code: string, timeMs = Date.now()) {
  const clean = code.replace(/\D/g, "");
  if (clean.length !== DIGITS) return false;
  const expected = Buffer.from(clean);
  for (const skew of [-1, 0, 1]) {
    const candidate = Buffer.from(totpAt(secret, timeMs + skew * PERIOD * 1000));
    if (candidate.length === expected.length && timingSafeEqual(candidate, expected)) return true;
  }
  return false;
}

export function otpauthUrl(secret: string) {
  return `otpauth://totp/${encodeURIComponent("UABC.app")}:${encodeURIComponent("admin")}?secret=${secret}&issuer=${encodeURIComponent("UABC.app")}&algorithm=SHA1&digits=${DIGITS}&period=${PERIOD}`;
}

export function groupedSecret(secret: string) {
  return secret.replace(/[^A-Z2-7]/gi, "").toUpperCase().match(/.{1,4}/g)?.join(" ") ?? secret;
}
