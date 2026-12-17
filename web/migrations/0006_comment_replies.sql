ALTER TABLE feed_comments ADD COLUMN parent_id TEXT REFERENCES feed_comments(id) ON DELETE CASCADE;
CREATE INDEX feed_comments_parent ON feed_comments(parent_id, created_at);
