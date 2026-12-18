CREATE TABLE service_checks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  component TEXT NOT NULL,
  checked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ok INTEGER NOT NULL CHECK (ok IN (0, 1))
);
CREATE INDEX service_checks_recent ON service_checks(component, checked_at DESC);

CREATE TABLE cima_shard_heartbeat (
  shard_id INTEGER PRIMARY KEY,
  last_seen TEXT NOT NULL,
  guild_count INTEGER NOT NULL DEFAULT 0
);
