CREATE TABLE post_public_ids (
  number INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id TEXT NOT NULL UNIQUE REFERENCES feed_posts(id) ON DELETE CASCADE
);
INSERT INTO post_public_ids (post_id)
SELECT id FROM feed_posts ORDER BY created_at, rowid;
CREATE TRIGGER post_public_ids_insert AFTER INSERT ON feed_posts
BEGIN
  INSERT INTO post_public_ids (post_id) VALUES (NEW.id);
END;
