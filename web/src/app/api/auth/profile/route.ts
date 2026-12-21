import { deleteMedia, storeMedia } from "@/lib/platform";
import { readBoundedFormData, RequestBodyTooLargeError } from "@/lib/bounded-body";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { isValidAcademicSelection } from "@/lib/academic-offer";

export const runtime = "nodejs";

const usernamePattern = /^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$/;
const imageLimits = { avatar: 2 * 1024 * 1024, banner: 4 * 1024 * 1024 } as const;

function cleanName(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value && parsed <= new Date();
}

function validImage(file: File, kind: keyof typeof imageLimits) {
  return file.size > 0 && file.size <= imageLimits[kind] && ["image/png", "image/jpeg", "image/webp"].includes(file.type);
}

function matchesImageBytes(data: Buffer, mime: string) {
  if (mime === "image/png") return data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mime === "image/jpeg") return data.length >= 3 && data[0] === 255 && data[1] === 216 && data[2] === 255;
  return mime === "image/webp" && data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
}

async function writeProfileImages(accountId: string, avatar: Buffer | null, banner: Buffer | null,
  write: (avatarData: Buffer | null, bannerData: Buffer | null) => unknown, clearMissing = false) {
  const old = await db().prepare("SELECT avatar_data, banner_data FROM users WHERE id = ?").get(accountId) as
    { avatar_data: Buffer | string | null; banner_data: Buffer | string | null } | undefined;
  let avatarData: Buffer | null = null;
  let bannerData: Buffer | null = null;
  try {
    avatarData = await storeMedia(avatar);
    bannerData = await storeMedia(banner);
    await write(avatarData, bannerData);
  } catch (error) {
    await deleteMedia(avatarData);
    await deleteMedia(bannerData);
    throw error;
  }
  if (avatar || clearMissing) await deleteMedia(old?.avatar_data ?? null);
  if (banner || clearMissing) await deleteMedia(old?.banner_data ?? null);
}

async function profileForm(request: Request) {
  try { return await readBoundedFormData(request, 7_000_000); }
  catch (error) {
    if (error instanceof RequestBodyTooLargeError) throw error;
    return null;
  }
}

export async function GET(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const username = new URL(request.url).searchParams.get("username")?.trim().toLowerCase() ?? "";
  if (!usernamePattern.test(username)) return NextResponse.json({ available: false });
  const match = await db().prepare("SELECT id FROM users WHERE username = ?").get(username) as { id: string } | undefined;
  return NextResponse.json({ available: !match || match.id === account.id });
}

export async function POST(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  let form: FormData | null;
  try { form = await profileForm(request); }
  catch (error) { return NextResponse.json({ error: (error as Error).message }, { status: 413 }); }
  if (!form) return NextResponse.json({ error: "No pudimos leer tu perfil." }, { status: 400 });

  const username = cleanName(form.get("username")).toLowerCase();
  const firstName = cleanName(form.get("firstName"));
  const lastName = cleanName(form.get("lastName"));
  const color = cleanName(form.get("color"));
  const bio = cleanName(form.get("bio"));
  const birthDate = cleanName(form.get("birthDate"));
  const campus = cleanName(form.get("campus"));
  const faculty = cleanName(form.get("faculty"));
  const career = cleanName(form.get("career"));
  const avatar = form.get("avatar");
  const banner = form.get("banner");
  if (!usernamePattern.test(username)) return NextResponse.json({ error: "Elige un usuario de 3 a 24 caracteres: letras, números, puntos o guiones bajos.", field: "username" }, { status: 400 });
  if (firstName.length < 2 || firstName.length > 80) return NextResponse.json({ error: "Escribe tu primer nombre.", field: "firstName" }, { status: 400 });
  if (lastName.length < 2 || lastName.length > 80) return NextResponse.json({ error: "Escribe tu apellido.", field: "lastName" }, { status: 400 });
  if (!isValidAcademicSelection({ campus, faculty, career })) return NextResponse.json({ error: "Elige un campus, unidad académica y carrera válidos.", field: "academic" }, { status: 400 });
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return NextResponse.json({ error: "Elige un color.", field: "color" }, { status: 400 });
  if (bio.length > 240) return NextResponse.json({ error: "La bio puede tener hasta 240 caracteres.", field: "bio" }, { status: 400 });
  if (birthDate && !validDate(birthDate)) return NextResponse.json({ error: "Elige una fecha de nacimiento válida.", field: "birthDate" }, { status: 400 });
  for (const [kind, file] of [["avatar", avatar], ["banner", banner]] as const) {
    if (file !== null && (!(file instanceof File) || !validImage(file, kind))) {
      return NextResponse.json({ error: `La imagen de ${kind === "avatar" ? "avatar" : "banner"} debe ser PNG, JPEG o WebP y pesar menos de ${kind === "avatar" ? 2 : 4} MB.`, field: kind }, { status: 400 });
    }
  }

  const avatarBuffer = avatar instanceof File ? Buffer.from(await avatar.arrayBuffer()) : null;
  const bannerBuffer = banner instanceof File ? Buffer.from(await banner.arrayBuffer()) : null;
  if (avatarBuffer && avatar instanceof File && !matchesImageBytes(avatarBuffer, avatar.type)) return NextResponse.json({ error: "El avatar no es una imagen válida.", field: "avatar" }, { status: 400 });
  if (bannerBuffer && banner instanceof File && !matchesImageBytes(bannerBuffer, banner.type)) return NextResponse.json({ error: "El banner no es una imagen válida.", field: "banner" }, { status: 400 });
  try {
    await writeProfileImages(account.id, avatarBuffer, bannerBuffer, (avatarData, bannerData) =>
      db().prepare(`UPDATE users SET username = ?, first_name = ?, last_name = ?, name = ?, campus = ?, faculty = ?, career = ?, favorite_color = ?, bio = ?, birth_date = ?, avatar_data = ?, avatar_mime = ?, banner_data = ?, banner_mime = ? WHERE id = ?`)
        .run(username, firstName, lastName, `${firstName} ${lastName}`, campus, faculty, career, color.toLowerCase(), bio, birthDate || null,
          avatarData, avatar instanceof File ? avatar.type : null, bannerData, banner instanceof File ? banner.type : null, account.id), true);
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE")) return NextResponse.json({ error: "Ese nombre de usuario ya está ocupado.", field: "username" }, { status: 409 });
    throw error;
  }
  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  let form: FormData | null;
  try { form = await profileForm(request); }
  catch (error) { return NextResponse.json({ error: (error as Error).message }, { status: 413 }); }
  if (!form) return NextResponse.json({ error: "No pudimos leer tu perfil." }, { status: 400 });
  const username = cleanName(form.get("username")).toLowerCase().replace(/^@/, "");
  const firstName = cleanName(form.get("firstName"));
  const lastName = cleanName(form.get("lastName"));
  const bio = cleanName(form.get("bio"));
  const campus = cleanName(form.get("campus"));
  const faculty = cleanName(form.get("faculty"));
  const career = cleanName(form.get("career"));
  const websiteRaw = cleanName(form.get("website"));
  const color = cleanName(form.get("color"));
  const avatar = form.get("avatar");
  const banner = form.get("banner");
  const birthDate = cleanName(form.get("birthDate"));
  if (!usernamePattern.test(username)) return NextResponse.json({ error: "El usuario debe tener entre 3 y 24 caracteres." }, { status: 400 });
  if (firstName.length < 2 || firstName.length > 80 || lastName.length < 2 || lastName.length > 80) return NextResponse.json({ error: "Escribe tu nombre y apellido." }, { status: 400 });
  if (bio.length > 240) return NextResponse.json({ error: "La bio puede tener hasta 240 caracteres." }, { status: 400 });
  if (!isValidAcademicSelection({ campus, faculty, career })) return NextResponse.json({ error: "Elige un campus y carrera válidos." }, { status: 400 });
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return NextResponse.json({ error: "Elige un color de acento.", field: "color" }, { status: 400 });
  if (websiteRaw && !/^https?:\/\/.+/i.test(websiteRaw) && !/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(websiteRaw)) {
    return NextResponse.json({ error: "Escribe un sitio web válido." }, { status: 400 });
  }
  const website = websiteRaw
    ? (/^https?:\/\//i.test(websiteRaw) ? websiteRaw : `https://${websiteRaw}`).slice(0, 200)
    : null;
  if (avatar !== null && (!(avatar instanceof File) || !validImage(avatar, "avatar"))) return NextResponse.json({ error: "El avatar debe ser JPG, PNG o WebP y pesar hasta 2 MB." }, { status: 400 });
  if (banner !== null && (!(banner instanceof File) || !validImage(banner, "banner"))) return NextResponse.json({ error: "El banner debe ser JPG, PNG o WebP y pesar hasta 4 MB." }, { status: 400 });
  if (birthDate && !validDate(birthDate)) return NextResponse.json({ error: "Elige una fecha de nacimiento válida." }, { status: 400 });
  const current = await db().prepare("SELECT username, username_changed_at FROM users WHERE id = ?")
    .get(account.id) as { username: string | null; username_changed_at: string | null } | undefined;
  const usernameChanged = (current?.username ?? "").toLowerCase() !== username;
  if (usernameChanged && current?.username_changed_at) {
    const changedAt = Date.parse(current.username_changed_at.includes("T") ? current.username_changed_at : `${current.username_changed_at.replace(" ", "T")}Z`);
    if (Number.isFinite(changedAt) && Date.now() - changedAt < 14 * 24 * 60 * 60 * 1000) {
      return NextResponse.json({ error: "El usuario solo se puede cambiar cada 14 días.", field: "username" }, { status: 429 });
    }
  }
  const avatarBuffer = avatar instanceof File ? Buffer.from(await avatar.arrayBuffer()) : null;
  const bannerBuffer = banner instanceof File ? Buffer.from(await banner.arrayBuffer()) : null;
  if (avatarBuffer && avatar instanceof File && !matchesImageBytes(avatarBuffer, avatar.type)) return NextResponse.json({ error: "El avatar no es una imagen válida." }, { status: 400 });
  if (bannerBuffer && banner instanceof File && !matchesImageBytes(bannerBuffer, banner.type)) return NextResponse.json({ error: "El banner no es una imagen válida." }, { status: 400 });
  try {
    await writeProfileImages(account.id, avatarBuffer, bannerBuffer, (avatarData, bannerData) =>
      db().prepare(`UPDATE users SET username = ?, first_name = ?, last_name = ?, name = ?, bio = ?, campus = ?, faculty = ?, career = ?, favorite_color = ?, birth_date = ?,
        website = ?, show_campus = 1, show_faculty = 0, show_career = 1,
        username_changed_at = CASE WHEN ? THEN datetime('now') ELSE username_changed_at END,
        avatar_data = COALESCE(?, avatar_data), avatar_mime = COALESCE(?, avatar_mime),
        banner_data = COALESCE(?, banner_data), banner_mime = COALESCE(?, banner_mime) WHERE id = ?`)
        .run(username, firstName, lastName, `${firstName} ${lastName}`, bio, campus, faculty, career, color.toLowerCase(), birthDate || null,
          website, usernameChanged ? 1 : 0, avatarData, avatar instanceof File ? avatar.type : null,
          bannerData, banner instanceof File ? banner.type : null, account.id));
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE")) return NextResponse.json({ error: "Ese nombre de usuario ya está ocupado." }, { status: 409 });
    throw error;
  }
  return NextResponse.json({ ok: true });
}
