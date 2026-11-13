import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";

export type Account = { id: string; name: string; email: string; created_at: string };
export type ReviewRow = { id: string; teacher_key: string; rating: number; body: string; created_at: string; author: string };
export type SavedPlanRow = { id: string; name: string; career: string; period: string; data: string; created_at: string };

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
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS feed_posts_recent ON feed_posts(created_at DESC);
  `);
  if (!(database.pragma("table_info(users)") as { name: string }[]).some((column) => column.name === "campus")) {
    database.exec("ALTER TABLE users ADD COLUMN campus TEXT");
  }
  const userColumns = new Set((database.pragma("table_info(users)") as { name: string }[]).map((column) => column.name));
  for (const [column, definition] of Object.entries({
    username: "TEXT", first_name: "TEXT", last_name: "TEXT", favorite_color: "TEXT",
    bio: "TEXT", birth_date: "TEXT", avatar_data: "BLOB", avatar_mime: "TEXT",
    banner_data: "BLOB", banner_mime: "TEXT",
  })) {
    if (!userColumns.has(column)) database.exec(`ALTER TABLE users ADD COLUMN ${column} ${definition}`);
  }
  database.exec("CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users(username) WHERE username IS NOT NULL");
  connection = database;
  return database;
}

export function allReviews(): ReviewRow[] {
  return db().prepare(`SELECT reviews.id, teacher_key, rating, body, reviews.created_at, users.name AS author
    FROM reviews JOIN users ON users.id = reviews.user_id ORDER BY reviews.created_at DESC`).all() as ReviewRow[];
}

export function plansForUser(userId: string): SavedPlanRow[] {
  return db().prepare("SELECT id, name, career, period, data, created_at FROM saved_plans WHERE user_id = ? ORDER BY created_at DESC LIMIT 20").all(userId) as SavedPlanRow[];
}
