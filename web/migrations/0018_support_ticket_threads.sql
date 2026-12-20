ALTER TABLE support_tickets ADD COLUMN ticket_number INTEGER;
UPDATE support_tickets
SET ticket_number = (
  SELECT COUNT(*) FROM support_tickets AS earlier
  WHERE earlier.created_at < support_tickets.created_at
     OR (earlier.created_at = support_tickets.created_at AND earlier.id <= support_tickets.id)
)
WHERE ticket_number IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS support_tickets_number ON support_tickets(ticket_number);

CREATE TABLE IF NOT EXISTS support_ticket_messages (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS support_ticket_messages_ticket ON support_ticket_messages(ticket_id, created_at);

CREATE TABLE IF NOT EXISTS support_ticket_reads (
  ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_read_message_id TEXT,
  PRIMARY KEY (ticket_id, user_id)
);
