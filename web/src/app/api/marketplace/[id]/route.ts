import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { batch, deleteMedia, storeMedia } from "@/lib/platform";
import { MediaError, releaseMediaBytes, reserveMediaBytes } from "@/lib/media";
import { readBoundedFormData, RequestBodyTooLargeError } from "@/lib/bounded-body";
import { db, marketplaceItems } from "@/lib/db";
import { academicOptions } from "@/lib/academic-offer";

export const runtime = "nodejs";

function imageIsValid(buffer: Buffer, mime: string) {
  if (mime === "image/jpeg") return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mime === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mime === "image/webp") return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  return false;
}

async function ownedItem(id: string, userId: string) {
  return await db().prepare("SELECT id, user_id FROM marketplace_items WHERE id = ? AND user_id = ?").get(id, userId) as { id: string; user_id: string } | undefined;
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const { id } = await context.params;
  if (!await ownedItem(id, account.id)) return NextResponse.json({ error: "Artículo no encontrado." }, { status: 404 });

  let form: FormData | null = null;
  try { form = await readBoundedFormData(request, 7_000_000); }
  catch (error) {
    return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? error.message : "No pudimos leer la publicación." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 });
  }
  if (!form) return NextResponse.json({ error: "No pudimos leer la publicación." }, { status: 400 });

  const read = (key: string) => String(form.get(key) ?? "").trim();
  const title = read("title");
  const description = read("description");
  const category = read("category");
  const campus = read("campus");
  const price = Number(read("price"));
  const phoneDigits = read("whatsapp").replace(/[\s()+-]/g, "");
  const whatsapp = /^\d{10}$/.test(phoneDigits) ? `52${phoneDigits}` : phoneDigits;
  const files = form.getAll("photos").filter((file) => file instanceof File && file.size > 0) as File[];
  const replacePhotos = form.get("replace_photos") === "1";

  if (title.length < 4 || title.length > 80) return NextResponse.json({ error: "El título debe tener entre 4 y 80 caracteres." }, { status: 400 });
  if (description.length < 10 || description.length > 1000) return NextResponse.json({ error: "Describe el artículo con 10 a 1000 caracteres." }, { status: 400 });
  if (!["Libros y apuntes", "Tecnología", "Ropa", "Otros"].includes(category)) return NextResponse.json({ error: "Elige una categoría." }, { status: 400 });
  if (!Number.isSafeInteger(price) || price < 0 || price > 1_000_000) return NextResponse.json({ error: "Escribe un precio válido en pesos." }, { status: 400 });
  if (!academicOptions.some((option) => option.campus === campus)) return NextResponse.json({ error: "Elige un campus válido." }, { status: 400 });
  if (!/^\d{12}$/.test(whatsapp) && !/^\d{10,15}$/.test(whatsapp)) return NextResponse.json({ error: "Escribe un WhatsApp válido." }, { status: 400 });

  if (replacePhotos) {
    if (files.length < 1 || files.length > 3 || files.some((file) => file.size > 2 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
      return NextResponse.json({ error: "Agrega de una a tres fotos JPG, PNG o WebP de hasta 2 MB cada una." }, { status: 400 });
    }
    const photos = await Promise.all(files.map(async (file) => ({ mime: file.type, data: Buffer.from(await file.arrayBuffer()) })));
    if (photos.some((photo) => !imageIsValid(photo.data, photo.mime))) return NextResponse.json({ error: "Una foto no es una imagen válida." }, { status: 400 });

    const existing = await db().prepare("SELECT data, size FROM marketplace_photos WHERE item_id = ?").all(id) as { data: Buffer | string | null; size: number }[];
    const oldBytes = existing.reduce((total, photo) => total + (photo.size || 0), 0);
    const newBytes = photos.reduce((total, photo) => total + photo.data.length, 0);
    try { await reserveMediaBytes(account.id, newBytes); }
    catch (error) { return NextResponse.json({ error: error instanceof MediaError ? error.message : "No pudimos guardar las fotos." }, { status: 413 }); }

    const stored: (Buffer | string | null)[] = [];
    try {
      const rows: [string, ...unknown[]][] = [
        ["UPDATE marketplace_items SET title = ?, description = ?, category = ?, price = ?, campus = ?, whatsapp = ? WHERE id = ? AND user_id = ?",
          title, description, category, price, campus, whatsapp, id, account.id],
        ["DELETE FROM marketplace_photos WHERE item_id = ?", id],
      ];
      for (const [position, photo] of photos.entries()) {
        const data = await storeMedia(photo.data);
        stored.push(data);
        rows.push(["INSERT INTO marketplace_photos (item_id, position, mime, data, size) VALUES (?, ?, ?, ?, ?)",
          id, position, photo.mime, data, photo.data.length]);
      }
      await batch(rows);
      for (const photo of existing) await deleteMedia(photo.data);
      await releaseMediaBytes(account.id, oldBytes);
    } catch (error) {
      for (const data of stored) await deleteMedia(data);
      await releaseMediaBytes(account.id, newBytes);
      throw error;
    }
  } else {
    await db().prepare("UPDATE marketplace_items SET title = ?, description = ?, category = ?, price = ?, campus = ?, whatsapp = ? WHERE id = ? AND user_id = ?")
      .run(title, description, category, price, campus, whatsapp, id, account.id);
  }

  return NextResponse.json({ item: (await marketplaceItems()).find((item) => item.id === id) });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const { id } = await context.params;
  if (!await ownedItem(id, account.id)) return NextResponse.json({ error: "Artículo no encontrado." }, { status: 404 });
  const photos = await db().prepare("SELECT data, size FROM marketplace_photos WHERE item_id = ?").all(id) as { data: Buffer | string | null; size: number }[];
  const bytes = photos.reduce((total, photo) => total + (photo.size || 0), 0);
  await db().prepare("DELETE FROM marketplace_items WHERE id = ? AND user_id = ?").run(id, account.id);
  for (const photo of photos) await deleteMedia(photo.data);
  if (bytes) await releaseMediaBytes(account.id, bytes);
  return NextResponse.json({ ok: true });
}
