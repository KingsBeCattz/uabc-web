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

  it("stores a 4000 character feed post and rejects one character more", async () => {
    process.env.RUTA_DB_PATH = ":memory:";
    vi.resetModules();
    const { db } = await import("./db");
    const { FEED_POST_BODY_MAX } = await import("./feed-limits");
    const database = db();
    database.prepare("INSERT INTO users (id, name, email, password_hash, salt) VALUES ('me', 'Diane', 'diane@test.invalid', 'x', 'x')").run();
    database.prepare("INSERT INTO feed_posts (id, user_id, body) VALUES (?, ?, ?)").run("long", "me", "x".repeat(FEED_POST_BODY_MAX));
    expect(() => database.prepare("INSERT INTO feed_posts (id, user_id, body) VALUES (?, ?, ?)").run("too", "me", "x".repeat(FEED_POST_BODY_MAX + 1))).toThrow();
  });
});

describe("feed post body check rebuild", () => {
  it("raises the body cap without deleting comments or public numbers", async () => {
    const fs = await import("node:fs");
    const os = await import("node:os");
    const path = await import("node:path");
    const Database = (await import("better-sqlite3")).default;
    const file = path.join(os.tmpdir(), `uabc-feed-limit-${process.pid}.sqlite`);
    for (const suffix of ["", "-wal", "-shm"]) try { fs.unlinkSync(file + suffix); } catch { /* previous run */ }
    const old = new Database(file);
    old.pragma("foreign_keys = ON");
    old.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE feed_posts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE feed_comments (
        id TEXT PRIMARY KEY,
        post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 500),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE post_public_ids (
        number INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id TEXT NOT NULL UNIQUE REFERENCES feed_posts(id) ON DELETE CASCADE
      );
    `);
    old.prepare("INSERT INTO users (id, name, email, password_hash, salt) VALUES ('me', 'Diane', 'd@test.invalid', 'x', 'x')").run();
    old.prepare("INSERT INTO feed_posts (id, user_id, body) VALUES ('p1', 'me', 'Hola')").run();
    old.prepare("INSERT INTO feed_comments (id, post_id, user_id, body) VALUES ('c1', 'p1', 'me', 'Ok')").run();
    old.prepare("INSERT INTO post_public_ids (post_id) VALUES ('p1')").run();
    old.close();

    process.env.RUTA_DB_PATH = file;
    vi.resetModules();
    const { db } = await import("./db");
    const { FEED_POST_BODY_MAX } = await import("./feed-limits");
    const database = db();
    expect((database.prepare("SELECT COUNT(*) AS n FROM feed_comments").get() as { n: number }).n).toBe(1);
    expect((database.prepare("SELECT number FROM post_public_ids WHERE post_id = 'p1'").get() as { number: number }).number).toBe(1);
    const sql = (database.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'feed_posts'").get() as { sql: string }).sql;
    expect(sql).toContain(`BETWEEN 1 AND ${FEED_POST_BODY_MAX}`);
    database.prepare("INSERT INTO feed_posts (id, user_id, body) VALUES (?, ?, ?)").run("long", "me", "x".repeat(FEED_POST_BODY_MAX));
  });

  it("applies the d1 body-limit migration without cascading comments", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const Database = (await import("better-sqlite3")).default;
    const { FEED_POST_BODY_MAX } = await import("./feed-limits");
    const database = new Database(":memory:");
    database.pragma("foreign_keys = ON");
    database.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE feed_posts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE feed_comments (
        id TEXT PRIMARY KEY,
        post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        parent_id TEXT REFERENCES feed_comments(id) ON DELETE CASCADE,
        body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 500),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE post_public_ids (
        number INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id TEXT NOT NULL UNIQUE REFERENCES feed_posts(id) ON DELETE CASCADE
      );
      CREATE TRIGGER post_public_ids_insert AFTER INSERT ON feed_posts
      BEGIN INSERT INTO post_public_ids (post_id) VALUES (NEW.id); END;
    `);
    database.prepare("INSERT INTO users (id, name, email, password_hash, salt) VALUES ('me', 'Diane', 'd@test.invalid', 'x', 'x')").run();
    database.prepare("INSERT INTO feed_posts (id, user_id, body) VALUES ('p1', 'me', 'Hola')").run();
    database.prepare("INSERT INTO feed_comments (id, post_id, user_id, parent_id, body) VALUES ('c1', 'p1', 'me', NULL, 'Ok')").run();
    database.prepare("INSERT INTO feed_comments (id, post_id, user_id, parent_id, body) VALUES ('c2', 'p1', 'me', 'c1', 'Re')").run();
    database.exec(fs.readFileSync(path.join(process.cwd(), "migrations", "0029_feed_post_body_limit.sql"), "utf8"));
    expect((database.prepare("SELECT COUNT(*) AS n FROM feed_comments").get() as { n: number }).n).toBe(2);
    expect((database.prepare("SELECT number FROM post_public_ids WHERE post_id = 'p1'").get() as { number: number }).number).toBe(1);
    const sql = (database.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'feed_posts'").get() as { sql: string }).sql;
    expect(sql).toContain("BETWEEN 1 AND 4000");
    expect(sql).not.toContain("body_legacy");
    database.prepare("INSERT INTO feed_posts (id, user_id, body) VALUES (?, ?, ?)").run("long", "me", "x".repeat(FEED_POST_BODY_MAX));
    expect(() => database.prepare("INSERT INTO feed_posts (id, user_id, body) VALUES (?, ?, ?)").run("too", "me", "x".repeat(FEED_POST_BODY_MAX + 1))).toThrow();
  });
});
