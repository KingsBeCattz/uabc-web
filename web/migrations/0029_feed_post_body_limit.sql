-- Raise feed post body CHECK from 1000 to 4000.
-- D1 always enforces foreign keys; ON DELETE CASCADE is implemented as
-- triggers, so DROP TABLE feed_posts nested too deep on production and can
-- wipe likes, comments, and public numbers (see 0020). Rename/add/drop the
-- body column instead so child rows stay put.
DROP TABLE IF EXISTS feed_posts_new;

ALTER TABLE feed_posts RENAME COLUMN body TO body_legacy;
ALTER TABLE feed_posts ADD COLUMN body TEXT NOT NULL DEFAULT ' ' CHECK (length(body) BETWEEN 1 AND 4000);
UPDATE feed_posts SET body = body_legacy;
ALTER TABLE feed_posts DROP COLUMN body_legacy;

CREATE TRIGGER IF NOT EXISTS post_public_ids_insert AFTER INSERT ON feed_posts
BEGIN
  INSERT INTO post_public_ids (post_id) VALUES (NEW.id);
END;
