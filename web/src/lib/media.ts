import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { storeMedia } from "@/lib/platform";

export type MediaOwner = "post" | "comment" | "message";
export type MediaItem = { id: string; filename: string; mime: string; size: number };
type PreparedMedia = { filename: string; mime: string; data: Buffer };

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const fileTypes = new Set([
  "application/pdf", "text/plain", "application/zip", "application/x-zip-compressed",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

export class MediaError extends Error {}

function matchesMime(data: Buffer, mime: string): boolean {
  if (mime === "image/jpeg") return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  if (mime === "image/png") return data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mime === "image/webp") return data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
  if (mime === "application/pdf") return data.toString("ascii", 0, 5) === "%PDF-";
  if (mime === "text/plain") return !data.includes(0);
  return data[0] === 0x50 && data[1] === 0x4b && [0x03, 0x05, 0x07].includes(data[2]);
}

export async function readSubmission(request: Request, maxBody: number): Promise<{ body: string; media: PreparedMedia[]; parentId: string | null }> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    const input = await request.json().catch(() => null);
    return { body: typeof input?.body === "string" ? input.body.trim() : "", media: [], parentId: typeof input?.parent_id === "string" ? input.parent_id : null };
  }
  const form = await request.formData().catch(() => null);
  if (!form) throw new MediaError("No pudimos leer los archivos.");
  return readFormSubmission(form, maxBody);
}

export async function readFormSubmission(form: FormData, maxBody: number): Promise<{ body: string; media: PreparedMedia[]; parentId: string | null }> {
  const body = String(form.get("body") ?? "").trim();
  const parentValue = form.get("parent_id");
  const parentId = typeof parentValue === "string" && parentValue ? parentValue : null;
  const entries = form.getAll("media");
  if (entries.length > 3) throw new MediaError("Puedes adjuntar hasta tres archivos.");
  const media: PreparedMedia[] = [];
  for (const entry of entries) {
    if (!(entry instanceof File)) throw new MediaError("El archivo no es válido.");
    const maxSize = imageTypes.has(entry.type) ? 5_000_000 : 10_000_000;
    if ((!imageTypes.has(entry.type) && !fileTypes.has(entry.type)) || entry.size < 1 || entry.size > maxSize)
      throw new MediaError("Usa fotos JPG, PNG o WebP de hasta 5 MB, o PDF, TXT, Office y ZIP de hasta 10 MB.");
    const data = Buffer.from(await entry.arrayBuffer());
    if (!matchesMime(data, entry.type)) throw new MediaError("El contenido del archivo no coincide con su formato.");
    media.push({ filename: entry.name.replace(/[\\/\r\n]/g, "_").slice(0, 120) || "archivo", mime: entry.type, data });
  }
  if (body.length > maxBody) throw new MediaError(`El texto puede tener hasta ${maxBody} caracteres.`);
  return { body: body || (media.length ? media.some(item => imageTypes.has(item.mime)) ? "Compartió una foto" : "Compartió un archivo" : ""), media, parentId };
}

export async function saveMedia(ownerType: MediaOwner, ownerId: string, media: PreparedMedia[]) {
  for (const [position, item] of media.entries()) {
    const data = await storeMedia(item.data);
    await db().prepare("INSERT INTO media_attachments (id, owner_type, owner_id, position, filename, mime, size, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(randomUUID(), ownerType, ownerId, position, item.filename, item.mime, item.data.length, data);
  }
}
