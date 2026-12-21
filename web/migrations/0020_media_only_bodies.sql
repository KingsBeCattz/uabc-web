-- Intentionally empty.
-- A previous version of this migration rebuilt feed_posts/feed_comments/direct_messages
-- with DROP TABLE and wiped child rows under D1. Do not recreate tables here.
-- Media-only bodies are stored as a single space in application code so the
-- existing length(body) BETWEEN 1 AND … checks still pass.
SELECT 1;
