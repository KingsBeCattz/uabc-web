ALTER TABLE direct_messages ADD COLUMN read_at TEXT;
CREATE INDEX IF NOT EXISTS direct_messages_unread ON direct_messages(recipient_id, read_at, created_at DESC);
