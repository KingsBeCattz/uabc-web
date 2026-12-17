import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { batch, deleteMedia, storeMedia } from "@/lib/platform";
import { MediaError, releaseMediaBytes, reserveMediaBytes } from "@/lib/media";
import { readBoundedFormData, RequestBodyTooLargeError } from "@/lib/bounded-body";
import { marketplaceItems } from "@/lib/db";
import { academicOptions } from "@/lib/academic-offer";

export const runtime = "nodejs";

function imageIsValid(buffer: Buffer, mime: string) {
  if (mime === "image/jpeg") return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mime === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mime === "image/webp") return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  return false;
}

export async function GET() {
  if (!await currentAccount()) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  return NextResponse.json({ items: await marketplaceItems() }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const account = await currentAccount();
  if (!account) return NextResponse.json({ error: "Inicia sesión para publicar." }, { status: 401 });
  let form: FormData | null = null;
  try { form = await readBoundedFormData(request, 7_000_000); }
  catch (error) { return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? error.message : "No pudimos leer la publicación." }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 }); }
  if (!form) return NextResponse.json({ error: "No pudimos leer la publicación." }, { status: 400 });
  const read = (key: string) => String(form.get(key) ?? "").trim();
  const title = read("title");
  const description = read("description");
  const category = read("category");
  const campus = read("campus");
  const price = Number(read("price"));
  const phoneDigits = read("whatsapp").replace(/[\s()+-]/g, "");
  const whatsapp = /^\d{10}$/.test(phoneDigits) ? `52${phoneDigits}` : phoneDigits;
  const files = form.getAll("photos");
  if (title.length < 4 || title.length > 80) return NextResponse.json({ error: "El título debe tener entre 4 y 80 caracteres." }, { status: 400 });
  if (description.length < 10 || description.length > 1000) return NextResponse.json({ error: "Describe el artículo con 10 a 1000 caracteres." }, { status: 400 });
  if (!["Libros y apuntes", "Tecnología", "Ropa", "Otros"].includes(category)) return NextResponse.json({ error: "Elige una categoría." }, { status: 400 });
  if (!Number.isSafeInteger(price) || price < 0 || price > 1_000_000) return NextResponse.json({ error: "Escribe un precio válido en pesos." }, { status: 400 });
  if (!academicOptions.some((option) => option.campus === campus)) return NextResponse.json({ error: "Elige un campus válido." }, { status: 400 });
  if (files.length < 1 || files.length > 3 || files.some((file) => !(file instanceof File) || file.size > 2 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
    return NextResponse.json({ error: "Agrega de una a tres fotos JPG, PNG o WebP de hasta 2 MB cada una." }, { status: 400 });
  }
  const photos = await Promise.all(files.map(async (file) => ({ mime: (file as File).type, data: Buffer.from(await (file as File).arrayBuffer()) })));
  if (photos.some((photo) => !imageIsValid(photo.data, photo.mime))) return NextResponse.json({ error: "Una foto no es una imagen válida." }, { status: 400 });
  const id = randomUUID();
  const rows: [string, ...unknown[]][] = [
    ["INSERT INTO marketplace_items (id, user_id, title, description, category, price, campus, whatsapp) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      id, account.id, title, description, category, price, campus, whatsapp],
  ];
  const bytes = photos.reduce((total, photo) => total + photo.data.length, 0);
  try { await reserveMediaBytes(account.id, bytes); }
  catch (error) { return NextResponse.json({ error: error instanceof MediaError ? error.message : "No pudimos guardar las fotos." }, { status: 413 }); }
  const stored: (Buffer | string | null)[] = [];
  try {
    for (const [position, photo] of photos.entries()) {
      const data = await storeMedia(photo.data);
      stored.push(data);
      rows.push(["INSERT INTO marketplace_photos (item_id, position, mime, data, size) VALUES (?, ?, ?, ?, ?)",
        id, position, photo.mime, data, photo.data.length]);
    }
    await batch(rows);
  } catch (error) {
    for (const data of stored) await deleteMedia(data);
    await releaseMediaBytes(account.id, bytes);
    throw error;
  }
  return NextResponse.json({ item: (await marketplaceItems()).find((item) => item.id === id) }, { status: 201 });
}
