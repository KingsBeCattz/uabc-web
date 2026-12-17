CREATE TABLE media_usage (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  used_bytes INTEGER NOT NULL DEFAULT 0 CHECK (used_bytes >= 0)
);
ALTER TABLE marketplace_photos ADD COLUMN size INTEGER NOT NULL DEFAULT 0;
INSERT INTO media_usage (user_id, used_bytes)
SELECT user_id, SUM(size) FROM (
  SELECT feed_posts.user_id, media_attachments.size FROM media_attachments
    JOIN feed_posts ON media_attachments.owner_type = 'post' AND media_attachments.owner_id = feed_posts.id
  UNION ALL
  SELECT feed_comments.user_id, media_attachments.size FROM media_attachments
    JOIN feed_comments ON media_attachments.owner_type = 'comment' AND media_attachments.owner_id = feed_comments.id
  UNION ALL
  SELECT direct_messages.sender_id, media_attachments.size FROM media_attachments
    JOIN direct_messages ON media_attachments.owner_type = 'message' AND media_attachments.owner_id = direct_messages.id
  UNION ALL
  SELECT marketplace_items.user_id, marketplace_photos.size FROM marketplace_photos
    JOIN marketplace_items ON marketplace_items.id = marketplace_photos.item_id
) GROUP BY user_id;
