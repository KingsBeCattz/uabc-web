import { afterEach, describe, expect, it, vi } from "vitest";

const previousPath = process.env.RUTA_DB_PATH;

afterEach(() => {
  if (previousPath === undefined) delete process.env.RUTA_DB_PATH;
  else process.env.RUTA_DB_PATH = previousPath;
  vi.resetModules();
});

describe("notificaciones personales", () => {
  it("assigns permanent sequential public numbers to posts", async () => {
    process.env.RUTA_DB_PATH = ":memory:";
    vi.resetModules();
    const { db, feedPostFor } = await import("./db");
    const database = db();
    database.prepare("INSERT INTO users (id, name, email, password_hash, salt) VALUES ('me', 'Diane', 'diane@test.invalid', 'x', 'x')").run();
    const insert = database.prepare("INSERT INTO feed_posts (id, user_id, body) VALUES (?, 'me', 'Hola')");
    insert.run("first");
    insert.run("second");
    expect((await feedPostFor("first", "me"))?.public_number).toBe(1);
    expect((await feedPostFor("second", "me"))?.public_number).toBe(2);
    database.prepare("DELETE FROM feed_posts WHERE id = 'first'").run();
    insert.run("third");
    expect((await feedPostFor("third", "me"))?.public_number).toBe(3);
  });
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

  it("incluye preview de imagen del post o comentario", async () => {
    process.env.RUTA_DB_PATH = ":memory:";
    vi.resetModules();
    const { db, personalNotificationsFor } = await import("./db");
    const database = db();
    const user = database.prepare("INSERT INTO users (id, name, email, password_hash, salt) VALUES (?, ?, ?, 'x', 'x')");
    user.run("me", "Diane", "diane@test.invalid");
    user.run("other", "Alex", "alex@test.invalid");
    database.prepare("INSERT INTO feed_posts (id, user_id, body) VALUES (?, ?, ?)").run("photo-post", "me", "Con foto");
    database.prepare("INSERT INTO media_attachments (id, owner_type, owner_id, position, filename, mime, size, data) VALUES (?, 'post', ?, 0, 'foto.jpg', 'image/jpeg', 4, ?)").run("post-media", "photo-post", Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
    database.prepare("INSERT INTO feed_likes (post_id, user_id, created_at) VALUES (?, ?, CURRENT_TIMESTAMP)").run("photo-post", "other");
    database.prepare("INSERT INTO feed_comments (id, post_id, user_id, body) VALUES (?, ?, ?, ?)").run("photo-comment", "photo-post", "other", "bonita");
    database.prepare("INSERT INTO media_attachments (id, owner_type, owner_id, position, filename, mime, size, data) VALUES (?, 'comment', ?, 0, 'reply.png', 'image/png', 8, ?)").run("comment-media", "photo-comment", Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

    const notifications = await personalNotificationsFor("me");
    expect(notifications.find((item) => item.id === "photo-post:other:like")?.preview_media_id).toBe("post-media");
    expect(notifications.find((item) => item.id === "photo-comment")?.preview_media_id).toBe("comment-media");
  });

  it("incluye avatar del solicitante en solicitudes de amistad", async () => {
    process.env.RUTA_DB_PATH = ":memory:";
    vi.resetModules();
    const { db, personalNotificationsFor } = await import("./db");
    const database = db();
    const user = database.prepare("INSERT INTO users (id, name, email, password_hash, salt, avatar_data, avatar_mime) VALUES (?, ?, ?, 'x', 'x', ?, ?)");
    user.run("me", "Diane", "diane@test.invalid", null, null);
    user.run("other", "Alex", "alex@test.invalid", Buffer.from([0xff, 0xd8, 0xff, 0xd9]), "image/jpeg");
    database.prepare("INSERT INTO friendships (id, requester_id, addressee_id, status) VALUES (?, ?, ?, 'pending')").run("friend-1", "other", "me");
    const notification = (await personalNotificationsFor("me")).find((item) => item.id === "friend-1:friend_request");
    expect(notification).toMatchObject({ kind: "friend_request", actor_id: "other", actor_avatar_id: "other", post_id: "friend-1" });
  });
});
