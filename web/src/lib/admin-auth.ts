import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { generateTotpSecret, groupedSecret, otpauthUrl, verifyTotp } from "@/lib/totp";

export const adminSessionCookie = "uabc_admin";
const sessionAgeSeconds = 60 * 60 * 12;
const attemptWindowMs = 10 * 60 * 1000;
const attemptLimit = 8;

export const adminSessionOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: sessionAgeSeconds,
};

type TotpRow = { secret: string; confirmed: number };

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function adminClientIp(request?: Request) {
  const forwarded = request?.headers.get("cf-connecting-ip") || request?.headers.get("x-forwarded-for") || "";
  return forwarded.split(",")[0]?.trim() || "local";
}

export async function adminTotpState() {
  return await db().prepare("SELECT secret, confirmed FROM admin_totp WHERE id = 'primary'").get() as TotpRow | undefined;
}

export async function ensureAdminTotp() {
  const existing = await adminTotpState();
  if (existing) return existing;
  const secret = generateTotpSecret();
  await db().prepare("INSERT INTO admin_totp (id, secret, confirmed) VALUES ('primary', ?, 0)").run(secret);
  return { secret, confirmed: 0 };
}

export async function adminSetupPayload() {
  const state = await ensureAdminTotp();
  if (state.confirmed) return { setup: false as const };
  const otpauth = otpauthUrl(state.secret);
  const qr = await QRCode.toString(otpauth, {
    type: "svg",
    margin: 1,
    width: 220,
    color: { dark: "#102016", light: "#ffffff" },
  });
  return {
    setup: true as const,
    secret: groupedSecret(state.secret),
    otpauth,
    qr,
  };
}

export async function tooManyAdminAttempts(ip: string) {
  const since = Date.now() - attemptWindowMs;
  await db().prepare("DELETE FROM admin_login_attempts WHERE created_at < ?").run(since);
  const row = await db().prepare("SELECT COUNT(*) AS count FROM admin_login_attempts WHERE ip = ? AND created_at >= ?")
    .get(ip, since) as { count: number };
  return Number(row?.count ?? 0) >= attemptLimit;
}

export async function recordAdminAttempt(ip: string) {
  await db().prepare("INSERT INTO admin_login_attempts (id, ip, created_at) VALUES (?, ?, ?)").run(randomUUID(), ip, Date.now());
}

export async function verifyAdminCode(code: string) {
  const state = await ensureAdminTotp();
  if (!verifyTotp(state.secret, code)) return false;
  if (!state.confirmed) {
    await db().prepare("UPDATE admin_totp SET confirmed = 1 WHERE id = 'primary'").run();
  }
  return true;
}

export async function newAdminSession() {
  const token = randomBytes(32).toString("base64url");
  await db().prepare("INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)")
    .run(hashToken(token), Date.now() + sessionAgeSeconds * 1000);
  return token;
}

export async function removeAdminSession(token: string) {
  await db().prepare("DELETE FROM admin_sessions WHERE token_hash = ?").run(hashToken(token));
}

export async function adminSessionValid(token?: string) {
  if (!token) return false;
  const row = await db().prepare("SELECT 1 AS ok FROM admin_sessions WHERE token_hash = ? AND expires_at > ?")
    .get(hashToken(token), Date.now()) as { ok: number } | undefined;
  return Boolean(row);
}

export async function currentAdminSession() {
  const token = (await cookies()).get(adminSessionCookie)?.value;
  return await adminSessionValid(token);
}

export async function requireAdminSession() {
  if (!await currentAdminSession()) return false;
  return true;
}

export function isAdminHost(host: string) {
  const name = host.split(":")[0]?.toLowerCase() ?? "";
  return name === "admin.uabc.app" || name === "admin.localhost";
}

export async function currentAdminHost() {
  return isAdminHost((await headers()).get("host") ?? "");
}

export async function adminHostGate() {
  if (await currentAdminHost()) return null;
  return new NextResponse(null, { status: 404 });
}

export function adminBasePath() {
  return "";
}
