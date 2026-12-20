INSERT INTO support_ticket_messages (id, ticket_id, sender_id, body, created_at)
SELECT support_tickets.id || ':opener', support_tickets.id, support_tickets.user_id, support_tickets.body, support_tickets.created_at
FROM support_tickets
WHERE NOT EXISTS (
  SELECT 1 FROM support_ticket_messages WHERE support_ticket_messages.ticket_id = support_tickets.id
);
