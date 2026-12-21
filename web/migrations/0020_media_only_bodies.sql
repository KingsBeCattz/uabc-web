-- Allow empty bodies for media-only posts, comments, and direct messages.
PRAGMA foreign_keys = OFF;

CREATE TABLE feed_posts_new (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 0 AND 1000),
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
  id, user_id, body, created_at, author_label, base_views, schedule_id,
  pinned_at, staff_pinned_at, staff_pinned_by, staff_pinned_until
)
SELECT
  id, user_id, body, created_at, author_label, base_views, schedule_id,
  pinned_at, staff_pinned_at, staff_pinned_by, staff_pinned_until
FROM feed_posts;
DROP TABLE feed_posts;
ALTER TABLE feed_posts_new RENAME TO feed_posts;
CREATE INDEX IF NOT EXISTS feed_posts_recent ON feed_posts(created_at DESC);
CREATE INDEX IF NOT EXISTS feed_posts_author_pinned ON feed_posts(user_id, pinned_at DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS feed_posts_staff_pinned ON feed_posts(staff_pinned_until DESC, staff_pinned_at DESC, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS feed_posts_schedule ON feed_posts(schedule_id) WHERE schedule_id IS NOT NULL;

CREATE TABLE feed_comments_new (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES feed_comments_new(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 0 AND 500),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO feed_comments_new (id, post_id, user_id, parent_id, body, created_at)
SELECT id, post_id, user_id, parent_id, body, created_at FROM feed_comments;
DROP TABLE feed_comments;
ALTER TABLE feed_comments_new RENAME TO feed_comments;
CREATE INDEX IF NOT EXISTS feed_comments_post ON feed_comments(post_id, created_at);
CREATE INDEX IF NOT EXISTS feed_comments_parent ON feed_comments(parent_id, created_at);

CREATE TABLE direct_messages_new (
  id TEXT PRIMARY KEY,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 0 AND 2000),
  item_id TEXT REFERENCES marketplace_items(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  read_at TEXT
);
INSERT INTO direct_messages_new (id, sender_id, recipient_id, body, item_id, created_at, read_at)
SELECT id, sender_id, recipient_id, body, item_id, created_at, read_at FROM direct_messages;
DROP TABLE direct_messages;
ALTER TABLE direct_messages_new RENAME TO direct_messages;
CREATE INDEX IF NOT EXISTS direct_messages_sender ON direct_messages(sender_id, recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS direct_messages_recipient ON direct_messages(recipient_id, sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS direct_messages_unread ON direct_messages(recipient_id, read_at, created_at DESC);

PRAGMA foreign_keys = ON;
