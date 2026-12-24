CREATE TABLE IF NOT EXISTS admin_totp (
  id TEXT PRIMARY KEY CHECK (id = 'primary'),
  secret TEXT NOT NULL,
  confirmed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_login_attempts (
  id TEXT PRIMARY KEY,
  ip TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS admin_login_attempts_ip ON admin_login_attempts(ip, created_at);

CREATE TABLE IF NOT EXISTS admin_restaurants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  campus TEXT NOT NULL,
  area TEXT NOT NULL DEFAULT '',
  hours TEXT NOT NULL DEFAULT '',
  cuisine TEXT NOT NULL DEFAULT 'Restaurante',
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  photo TEXT NOT NULL DEFAULT '',
  logo TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
