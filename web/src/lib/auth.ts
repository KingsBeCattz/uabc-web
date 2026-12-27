import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { db, type Account } from "@/lib/db";

export const sessionCookie = "ruta_session";
export const localAdminEmail = "admin@uabc.app.test";
const sessionAgeSeconds = 60 * 60 * 24 * 14;

type CredentialRow = Account & { password_hash: string; salt: string; };
export type Role = "user" | "admin" | "mod";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function registerAccount(name: string, email: string, password: string): Promise<Account> {
  const id = randomUUID();
  const salt = randomBytes(16).toString("hex");
  const passwordHash = scryptSync(password, salt, 64).toString("hex");
  await db().prepare("INSERT INTO users (id, name, email, password_hash, salt) VALUES (?, ?, ?, ?, ?)")
    .run(id, name.trim(), email.trim().toLowerCase(), passwordHash, salt);
  return await db().prepare("SELECT id, name, email, created_at FROM users WHERE id = ?").get(id) as Account;
}

export async function verifyAccount(email: string, password: string): Promise<Account | null> {
  const account = await db().prepare("SELECT * FROM users WHERE email = ?").get(email.trim().toLowerCase()) as CredentialRow | undefined;
  if (!account) return null;
  const actual = scryptSync(password, account.salt, 64);
  const expected = Buffer.from(account.password_hash, "hex");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  return { id: account.id, name: account.name, email: account.email, created_at: account.created_at };
}

export async function localAdminAccount(): Promise<Account> {
  if (process.env.NODE_ENV !== "development") throw new Error("Acceso local no disponible.");
  const database = db();
  const existing = await database.prepare("SELECT id, name, email, created_at, role FROM users WHERE email = ?")
    .get(localAdminEmail) as (Account & { role: string; }) | undefined;
  if (existing) {
    if (existing.role !== "admin") throw new Error("La cuenta admin local ya está ocupada.");
    return existing;
  }
  const account = await registerAccount("Admin UABC", localAdminEmail, randomBytes(48).toString("base64url"));
  await database.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(account.id);
  return account;
}

export async function newSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await db().prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .run(hashToken(token), userId, Date.now() + sessionAgeSeconds * 1000);
  return token;
}

export async function removeSession(token: string) {
  await db().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
}

export async function accountForToken(token?: string): Promise<Account | null> {
  if (!token) return null;
  return await db().prepare(`SELECT users.id, users.name, users.email, users.created_at FROM sessions
    JOIN users ON users.id = sessions.user_id WHERE token_hash = ? AND expires_at > ?`)
    .get(hashToken(token), Date.now()) as Account | undefined ?? null;
}

export async function currentTokenHash(): Promise<string | null> {
  const token = (await cookies()).get("session")?.value;
  return token ? hashToken(token) : null;
}

export async function currentAccount() {
  const token = (await cookies()).get(sessionCookie)?.value;
  return await accountForToken(token);
}

export async function currentAccountWithRole() {
  const account = await currentAccount();
  if (!account) return null;
  const row = await db().prepare("SELECT role FROM users WHERE id = ?").get(account.id) as { role: Role; } | undefined;
  return { ...account, role: row?.role ?? "user" };
}

export function validPassword(password: string) {
  return password.length >= 8 && password.length <= 200;
}

export const sessionOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: sessionAgeSeconds,
};
