-- Raise feed post body CHECK from 1000 to 4000.
-- Foreign keys must be off: children use ON DELETE CASCADE, and a DROP of
-- feed_posts would otherwise wipe likes, comments, and public numbers.
PRAGMA foreign_keys = OFF;

DROP TRIGGER IF EXISTS post_public_ids_insert;

CREATE TABLE feed_posts_new (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 4000),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  author_label TEXT,
  base_views INTEGER NOT NULL DEFAULT 0,
  schedule_id TEXT,
  pinned_at TEXT,
  staff_pinned_at TEXT,
  staff_pinned_by TEXT REFERENCES users(id),
  staff_pinned_until TEXT
);

INSERT INTO feed_posts_new (
  id, user_id, body, created_at, author_label, base_views,
  schedule_id, pinned_at, staff_pinned_at, staff_pinned_by, staff_pinned_until
)
SELECT
  id, user_id, body, created_at, author_label, base_views,
  schedule_id, pinned_at, staff_pinned_at, staff_pinned_by, staff_pinned_until
FROM feed_posts;

DROP TABLE feed_posts;
ALTER TABLE feed_posts_new RENAME TO feed_posts;

CREATE INDEX IF NOT EXISTS feed_posts_recent ON feed_posts(created_at DESC);
CREATE INDEX IF NOT EXISTS feed_posts_author_pinned ON feed_posts(user_id, pinned_at DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS feed_posts_staff_pinned ON feed_posts(staff_pinned_until DESC, staff_pinned_at DESC, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS feed_posts_schedule ON feed_posts(schedule_id) WHERE schedule_id IS NOT NULL;
CREATE TRIGGER IF NOT EXISTS post_public_ids_insert AFTER INSERT ON feed_posts
BEGIN
  INSERT INTO post_public_ids (post_id) VALUES (NEW.id);
END;

PRAGMA foreign_keys = ON;
