CREATE TABLE IF NOT EXISTS admin_hidden_places (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_place_files (
  place_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('photo', 'logo')),
  mime TEXT NOT NULL,
  data BLOB NOT NULL,
  PRIMARY KEY (place_id, kind)
);
