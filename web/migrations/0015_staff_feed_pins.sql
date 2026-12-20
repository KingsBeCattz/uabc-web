ALTER TABLE feed_posts ADD COLUMN staff_pinned_at TEXT;
ALTER TABLE feed_posts ADD COLUMN staff_pinned_by TEXT REFERENCES users(id);
ALTER TABLE feed_posts ADD COLUMN staff_pinned_until TEXT;
CREATE INDEX IF NOT EXISTS feed_posts_staff_pinned ON feed_posts(staff_pinned_until DESC, staff_pinned_at DESC, created_at DESC);
