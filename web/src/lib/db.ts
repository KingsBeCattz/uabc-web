import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";

export type Account = { id: string; name: string; email: string; created_at: string };
export type ReviewRow = { id: string; teacher_key: string; rating: number; body: string; tags: string; created_at: string; author: string; campus: string | null };
export type SavedPlanRow = { id: string; name: string; career: string; period: string; data: string; created_at: string };
export type FeedPostRow = { id: string; body: string; created_at: string; author: string; likes: number; comments: number; views: number; liked: number; allow_post_likes: number; allow_post_comments: number };
export type PersonalNotification = { id: string; kind: "like" | "comment"; actor: string; detail: string; post_id: string; created_at: string };
export type MarketplaceItemRow = { id: string; title: string; description: string; category: string; price: number; campus: string; whatsapp: string; seller: string; user_id: string; created_at: string; photo_count: number };
export type SupportTicketRow = { id: string; subject: string; body: string; status: "open" | "closed"; created_at: string; requester?: string };

let connection: Database.Database | undefined;

export function db() {
  if (connection) return connection;
  const filename = process.env.RUTA_DB_PATH ?? path.join(process.cwd(), "data", "ruta.sqlite");
  mkdirSync(path.dirname(filename), { recursive: true });
  const database = new Database(filename);
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS registration_codes (
      email TEXT PRIMARY KEY,
      code_hash TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      verified_token_hash TEXT,
      verified_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      teacher_key TEXT NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      body TEXT NOT NULL CHECK (length(body) BETWEEN 20 AND 1000),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (teacher_key, user_id)
    );
    CREATE INDEX IF NOT EXISTS reviews_teacher ON reviews(teacher_key, created_at DESC);
    CREATE TABLE IF NOT EXISTS saved_plans (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      career TEXT NOT NULL,
      period TEXT NOT NULL,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS plans_user ON saved_plans(user_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS feed_posts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
      author_label TEXT,
      base_views INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS feed_posts_recent ON feed_posts(created_at DESC);
    CREATE TABLE IF NOT EXISTS feed_likes (
      post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (post_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS feed_views (
      post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (post_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS feed_comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 500),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS feed_comments_post ON feed_comments(post_id, created_at);
    CREATE TABLE IF NOT EXISTS feed_reports (
      post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (post_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS marketplace_items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      price INTEGER NOT NULL CHECK (price >= 0),
      campus TEXT NOT NULL,
      whatsapp TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS marketplace_items_recent ON marketplace_items(created_at DESC);
    CREATE TABLE IF NOT EXISTS marketplace_photos (
      item_id TEXT NOT NULL REFERENCES marketplace_items(id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      mime TEXT NOT NULL,
      data BLOB NOT NULL,
      PRIMARY KEY (item_id, position)
    );
    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject TEXT NOT NULL CHECK (length(subject) BETWEEN 4 AND 100),
      body TEXT NOT NULL CHECK (length(body) BETWEEN 10 AND 2000),
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS support_tickets_user ON support_tickets(user_id, created_at DESC);
  `);
  const postColumns = new Set((database.pragma("table_info(feed_posts)") as { name: string }[]).map((column) => column.name));
  if (!postColumns.has("author_label")) database.exec("ALTER TABLE feed_posts ADD COLUMN author_label TEXT");
  if (!postColumns.has("base_views")) database.exec("ALTER TABLE feed_posts ADD COLUMN base_views INTEGER NOT NULL DEFAULT 0");
  if (!(database.pragma("table_info(feed_likes)") as { name: string }[]).some((column) => column.name === "created_at")) database.exec("ALTER TABLE feed_likes ADD COLUMN created_at TEXT");
  if (!(database.pragma("table_info(reviews)") as { name: string }[]).some((column) => column.name === "tags")) database.exec("ALTER TABLE reviews ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'");
  const demo = database.prepare("SELECT id FROM users WHERE email = ?").get("demo@uabc.app.test") as { id: string } | undefined;
  if (demo) {
    const seed = database.prepare(`INSERT OR IGNORE INTO feed_posts (id, user_id, body, author_label, base_views, created_at)
      VALUES (?, ?, ?, ?, ?, datetime('now', ?))`);
    for (const [id, name, body, views, age] of [
      ["seed-mariana", "Mariana R.", "¿Alguien ya armó su horario para el próximo semestre? Estoy buscando una opción sin clases los viernes.", 124, "-2 hours"],
      ["seed-diego", "Diego A.", "Encontré mis apuntes de Álgebra Superior. Si a alguien le sirven para repasar, se los puedo compartir.", 89, "-1 day"],
      ["seed-sofia", "Sofía M.", "¿Qué lugar cerca del campus recomiendan para comer entre clases? Tengo una hora libre al mediodía.", 56, "-2 days"],
    ] as const) seed.run(id, demo.id, body, name, views, age);
  }
  if (!(database.pragma("table_info(users)") as { name: string }[]).some((column) => column.name === "campus")) {
    database.exec("ALTER TABLE users ADD COLUMN campus TEXT");
  }
  const userColumns = new Set((database.pragma("table_info(users)") as { name: string }[]).map((column) => column.name));
  for (const [column, definition] of Object.entries({
    username: "TEXT", first_name: "TEXT", last_name: "TEXT", favorite_color: "TEXT",
    bio: "TEXT", birth_date: "TEXT", avatar_data: "BLOB", avatar_mime: "TEXT",
    banner_data: "BLOB", banner_mime: "TEXT", role: "TEXT NOT NULL DEFAULT 'user'",
    faculty: "TEXT", career: "TEXT",
    show_campus: "INTEGER NOT NULL DEFAULT 1", show_faculty: "INTEGER NOT NULL DEFAULT 1",
    show_career: "INTEGER NOT NULL DEFAULT 1", allow_post_likes: "INTEGER NOT NULL DEFAULT 1",
    allow_post_comments: "INTEGER NOT NULL DEFAULT 1",
  })) {
    if (!userColumns.has(column)) database.exec(`ALTER TABLE users ADD COLUMN ${column} ${definition}`);
  }
  database.exec("CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users(username) WHERE username IS NOT NULL");
  connection = database;
  return database;
}

const feedSelect = `SELECT feed_posts.id, feed_posts.body, feed_posts.created_at,
  COALESCE(feed_posts.author_label, users.username, users.name) AS author,
  users.allow_post_likes, users.allow_post_comments,
  feed_posts.base_views + (SELECT COUNT(*) FROM feed_views WHERE post_id = feed_posts.id) AS views,
  (SELECT COUNT(*) FROM feed_likes WHERE post_id = feed_posts.id) AS likes,
  (SELECT COUNT(*) FROM feed_comments WHERE post_id = feed_posts.id) AS comments,
  EXISTS(SELECT 1 FROM feed_likes WHERE post_id = feed_posts.id AND user_id = ?) AS liked
  FROM feed_posts JOIN users ON users.id = feed_posts.user_id`;

export function feedPostsFor(userId: string): FeedPostRow[] {
  return db().prepare(`${feedSelect} ORDER BY feed_posts.created_at DESC, feed_posts.rowid DESC LIMIT 30`).all(userId) as FeedPostRow[];
}

export function feedPostFor(postId: string, userId: string): FeedPostRow | undefined {
  return db().prepare(`${feedSelect} WHERE feed_posts.id = ?`).get(userId, postId) as FeedPostRow | undefined;
}

export function allReviews(): ReviewRow[] {
  return db().prepare(`SELECT reviews.id, teacher_key, rating, body, tags, reviews.created_at, users.name AS author, users.campus
    FROM reviews JOIN users ON users.id = reviews.user_id ORDER BY reviews.created_at DESC`).all() as ReviewRow[];
}

export function plansForUser(userId: string): SavedPlanRow[] {
  return db().prepare("SELECT id, name, career, period, data, created_at FROM saved_plans WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 100").all(userId) as SavedPlanRow[];
}

export function marketplaceItems(): MarketplaceItemRow[] {
  return db().prepare(`SELECT marketplace_items.*, COALESCE(users.username, users.name) AS seller,
    (SELECT COUNT(*) FROM marketplace_photos WHERE item_id = marketplace_items.id) AS photo_count
    FROM marketplace_items JOIN users ON users.id = marketplace_items.user_id
    ORDER BY marketplace_items.created_at DESC, marketplace_items.rowid DESC LIMIT 80`).all() as MarketplaceItemRow[];
}

export function supportTicketsFor(userId: string): SupportTicketRow[] {
  return db().prepare("SELECT id, subject, body, status, created_at FROM support_tickets WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 50").all(userId) as SupportTicketRow[];
}

export function allSupportTickets(): SupportTicketRow[] {
  return db().prepare(`SELECT support_tickets.id, subject, body, status, support_tickets.created_at,
    COALESCE(users.username, users.name) AS requester FROM support_tickets JOIN users ON users.id = support_tickets.user_id
    ORDER BY support_tickets.created_at DESC, support_tickets.rowid DESC LIMIT 100`).all() as SupportTicketRow[];
}

export function personalNotificationsFor(userId: string): PersonalNotification[] {
  return db().prepare(`
    SELECT feed_likes.post_id || ':' || feed_likes.user_id || ':like' AS id, 'like' AS kind,
      COALESCE(actor.username, actor.name) AS actor, substr(feed_posts.body, 1, 110) AS detail,
      feed_posts.id AS post_id, feed_likes.created_at AS created_at
    FROM feed_likes JOIN feed_posts ON feed_posts.id = feed_likes.post_id
      JOIN users AS actor ON actor.id = feed_likes.user_id
    WHERE feed_posts.user_id = ? AND feed_likes.user_id != ? AND feed_likes.created_at IS NOT NULL
    UNION ALL
    SELECT feed_comments.id, 'comment' AS kind, COALESCE(actor.username, actor.name) AS actor,
      substr(feed_comments.body, 1, 110) AS detail, feed_posts.id AS post_id, feed_comments.created_at
    FROM feed_comments JOIN feed_posts ON feed_posts.id = feed_comments.post_id
      JOIN users AS actor ON actor.id = feed_comments.user_id
    WHERE feed_comments.user_id != ? AND (feed_posts.user_id = ? OR EXISTS (
      SELECT 1 FROM feed_likes AS mine WHERE mine.post_id = feed_posts.id AND mine.user_id = ?))
    ORDER BY created_at DESC LIMIT 40
  `).all(userId, userId, userId, userId, userId) as PersonalNotification[];
}
