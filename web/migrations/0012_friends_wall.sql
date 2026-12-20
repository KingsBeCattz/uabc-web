CREATE TABLE friendships (
  id TEXT PRIMARY KEY,
  requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  addressee_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  responded_at TEXT,
  CHECK (requester_id != addressee_id)
);
CREATE UNIQUE INDEX friendships_pair_unique ON friendships(requester_id, addressee_id);
CREATE INDEX friendships_addressee_status ON friendships(addressee_id, status, created_at DESC);
CREATE INDEX friendships_requester_status ON friendships(requester_id, status, created_at DESC);

CREATE TABLE wall_posts (
  id TEXT PRIMARY KEY,
  wall_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 1000),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX wall_posts_wall_recent ON wall_posts(wall_user_id, created_at DESC);
