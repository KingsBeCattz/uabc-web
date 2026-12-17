ALTER TABLE feed_posts ADD COLUMN schedule_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS feed_posts_schedule ON feed_posts(schedule_id) WHERE schedule_id IS NOT NULL;
INSERT OR IGNORE INTO feed_posts (id, user_id, body, created_at, schedule_id)
SELECT 'schedule-' || id, user_id, 'Guardó un horario de ' || career, created_at, id FROM saved_plans;
