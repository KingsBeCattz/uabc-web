CREATE TABLE discord_levels (
  discord_id TEXT PRIMARY KEY,
  guild_id TEXT NOT NULL,
  xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
  last_awarded_at INTEGER NOT NULL DEFAULT 0,
  counting_numbers INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE discord_links (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  discord_id TEXT NOT NULL UNIQUE,
  discord_username TEXT NOT NULL,
  linked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE xp_awards (
  event_key TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  xp INTEGER NOT NULL CHECK (xp > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX xp_awards_user ON xp_awards(user_id, created_at DESC);

INSERT OR IGNORE INTO xp_awards (event_key, user_id, xp)
  SELECT 'post:' || id, user_id, 40 FROM feed_posts WHERE schedule_id IS NULL;
INSERT OR IGNORE INTO xp_awards (event_key, user_id, xp)
  SELECT 'schedule:' || id, user_id, 40 FROM saved_plans;
INSERT OR IGNORE INTO xp_awards (event_key, user_id, xp)
  SELECT 'comment:' || id, user_id, 40 FROM feed_comments;
INSERT OR IGNORE INTO xp_awards (event_key, user_id, xp)
  SELECT 'review:' || user_id || ':' || teacher_key, user_id, 120 FROM reviews;
