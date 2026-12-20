ALTER TABLE feed_posts ADD COLUMN pinned_at TEXT;
CREATE INDEX IF NOT EXISTS feed_posts_author_pinned ON feed_posts(user_id, pinned_at DESC, created_at DESC);
