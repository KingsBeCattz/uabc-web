import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";

export const verifiedEmailCookie = "ruta_verified_email";
const codeLifetime = 10 * 60 * 1000;
const verificationLifetime = 20 * 60 * 1000;

function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export async function issueRegistrationCode(email: string) {
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const database = db();
  await database.prepare("DELETE FROM registration_codes WHERE expires_at < ?").run(Date.now());
  await database.prepare(`INSERT INTO registration_codes (email, code_hash, expires_at, attempts)
    VALUES (?, ?, ?, 0) ON CONFLICT(email) DO UPDATE SET
    code_hash = excluded.code_hash, expires_at = excluded.expires_at,
    attempts = 0, verified_token_hash = NULL, verified_at = NULL`)
    .run(email, hash(code), Date.now() + codeLifetime);
  return code;
}

export async function verifyRegistrationCode(email: string, code: string) {
  const database = db();
  const row = await database.prepare("SELECT code_hash, expires_at, attempts FROM registration_codes WHERE email = ?")
    .get(email) as { code_hash: string; expires_at: number; attempts: number } | undefined;
  if (!row || row.expires_at < Date.now() || row.attempts >= 5) return null;
  await database.prepare("UPDATE registration_codes SET attempts = attempts + 1 WHERE email = ?").run(email);
  const actual = Buffer.from(hash(code), "hex");
  const expected = Buffer.from(row.code_hash, "hex");
  if (!timingSafeEqual(actual, expected)) return null;
  const token = randomBytes(32).toString("base64url");
  await database.prepare("UPDATE registration_codes SET verified_token_hash = ?, verified_at = ? WHERE email = ?")
    .run(hash(token), Date.now(), email);
  return token;
}

export async function consumeVerifiedEmail(email: string, token: string) {
  const result = await db().prepare(`DELETE FROM registration_codes WHERE email = ?
    AND verified_token_hash = ? AND verified_at > ?`)
    .run(email, hash(token), Date.now() - verificationLifetime);
  return result.changes === 1;
}
