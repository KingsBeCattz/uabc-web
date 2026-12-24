CREATE TABLE IF NOT EXISTS professor_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  campus TEXT NOT NULL,
  faculty TEXT NOT NULL,
  courses TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'added', 'rejected')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS professor_reports_user ON professor_reports(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS professor_reports_status ON professor_reports(status, created_at DESC);
