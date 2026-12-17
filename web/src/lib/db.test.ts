import { afterEach, describe, expect, it, vi } from "vitest";

const previousPath = process.env.RUTA_DB_PATH;

afterEach(() => {
  if (previousPath === undefined) delete process.env.RUTA_DB_PATH;
  else process.env.RUTA_DB_PATH = previousPath;
  vi.resetModules();
});

describe("notificaciones personales", () => {
  it("muestra solo likes y comentarios relacionados con la cuenta", async () => {
    process.env.RUTA_DB_PATH = ":memory:";
    vi.resetModules();
    const { db, personalNotificationsFor } = await import("./db");
    const database = db();
    const user = database.prepare("INSERT INTO users (id, name, email, password_hash, salt) VALUES (?, ?, ?, 'x', 'x')");
    user.run("me", "Diane", "diane@test.invalid");
    user.run("other", "Alex", "alex@test.invalid");
    user.run("third", "Sam", "sam@test.invalid");
    const post = database.prepare("INSERT INTO feed_posts (id, user_id, body) VALUES (?, ?, ?)");
    post.run("mine", "me", "Mi horario");
    post.run("followed", "other", "Busco compañeros");
    post.run("unrelated", "third", "Otra publicación");
    database.prepare("INSERT INTO feed_likes (post_id, user_id, created_at) VALUES (?, ?, CURRENT_TIMESTAMP)").run("mine", "other");
    database.prepare("INSERT INTO feed_likes (post_id, user_id, created_at) VALUES (?, ?, CURRENT_TIMESTAMP)").run("followed", "me");
    const comment = database.prepare("INSERT INTO feed_comments (id, post_id, user_id, body) VALUES (?, ?, ?, ?)");
    comment.run("on-mine", "mine", "other", "Qué buen horario");
    comment.run("on-followed", "followed", "third", "Yo también");
    comment.run("irrelevant", "unrelated", "other", "Hola");
    comment.run("own-comment", "followed", "me", "Estoy de acuerdo");

    expect((await personalNotificationsFor("me")).map((item) => item.id).sort()).toEqual([
      "mine:other:like", "on-followed", "on-mine",
    ].sort());
  });
});
