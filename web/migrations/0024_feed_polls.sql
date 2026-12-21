CREATE TABLE IF NOT EXISTS feed_poll_options (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
  label TEXT NOT NULL CHECK (length(trim(label)) BETWEEN 1 AND 80),
  position INTEGER NOT NULL CHECK (position BETWEEN 0 AND 3)
);
CREATE INDEX IF NOT EXISTS feed_poll_options_post ON feed_poll_options(post_id, position);

CREATE TABLE IF NOT EXISTS feed_poll_votes (
  post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  option_id TEXT NOT NULL REFERENCES feed_poll_options(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (post_id, user_id)
);
CREATE INDEX IF NOT EXISTS feed_poll_votes_option ON feed_poll_votes(option_id);
