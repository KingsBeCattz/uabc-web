import { describe, expect, it } from "vitest";
import { MediaError, readSubmission, saveMedia } from "./media";
import { db, feedPostFor } from "./db";

function requestWith(file: File) {
  const form = new FormData();
  form.append("media", file);
  return new Request("http://localhost/api/feed", { method: "POST", body: form });
}

describe("adjuntos", () => {
  it("permite una foto sin texto", async () => {
    const file = new File([new Uint8Array([0xff, 0xd8, 0xff, 0x00])], "foto.jpg", { type: "image/jpeg" });
    const result = await readSubmission(requestWith(file), 1000);
    expect(result.body).toBe("Compartió una foto");
    expect(result.media).toHaveLength(1);
  });

  it("rechaza contenido que finge ser una foto y no admite GIF", async () => {
    const fake = new File(["texto"], "foto.jpg", { type: "image/jpeg" });
    await expect(readSubmission(requestWith(fake), 1000)).rejects.toBeInstanceOf(MediaError);
    const gif = new File(["GIF89a"], "animacion.gif", { type: "image/gif" });
    await expect(readSubmission(requestWith(gif), 1000)).rejects.toBeInstanceOf(MediaError);
  });

  it("recupera los adjuntos de una publicación", async () => {
    process.env.RUTA_DB_PATH = ":memory:";
    db().prepare("INSERT INTO users (id, name, email, password_hash, salt) VALUES (?, ?, ?, ?, ?)").run("u1", "Ana", "ana@example.test", "hash", "salt");
    db().prepare("INSERT INTO feed_posts (id, user_id, body) VALUES (?, ?, ?)").run("p1", "u1", "Mira esto");
    const photo = new File([new Uint8Array([0xff, 0xd8, 0xff, 0x00])], "foto.jpg", { type: "image/jpeg" });
    const { media } = await readSubmission(requestWith(photo), 1000);
    await saveMedia("post", "p1", media);
    const post = await feedPostFor("p1", "u1");
    expect(JSON.parse(post?.media_json ?? "[]")).toMatchObject([{ filename: "foto.jpg", mime: "image/jpeg" }]);
  });
});
