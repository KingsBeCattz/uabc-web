-- Initial schema from the local SQLite application.
CREATE TABLE feed_comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 500),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

CREATE TABLE feed_likes (
      post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at TEXT,
      PRIMARY KEY (post_id, user_id)
    );

CREATE TABLE feed_posts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    , author_label TEXT, base_views INTEGER NOT NULL DEFAULT 0);

CREATE TABLE feed_reports (
      post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (post_id, user_id)
    );

CREATE TABLE feed_views (
      post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (post_id, user_id)
    );

CREATE TABLE marketplace_items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      price INTEGER NOT NULL CHECK (price >= 0),
      campus TEXT NOT NULL,
      whatsapp TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

CREATE TABLE marketplace_photos (
      item_id TEXT NOT NULL REFERENCES marketplace_items(id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      mime TEXT NOT NULL,
      data BLOB NOT NULL,
      PRIMARY KEY (item_id, position)
    );

CREATE TABLE registration_codes (email TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, verified_token_hash TEXT, verified_at INTEGER);

CREATE TABLE reviews (
      id TEXT PRIMARY KEY,
      teacher_key TEXT NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      body TEXT NOT NULL CHECK (length(body) BETWEEN 20 AND 1000),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, tags TEXT NOT NULL DEFAULT '[]',
      UNIQUE (teacher_key, user_id)
    );

CREATE TABLE saved_plans (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      career TEXT NOT NULL,
      period TEXT NOT NULL,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

CREATE TABLE sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );

CREATE TABLE support_tickets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject TEXT NOT NULL CHECK (length(subject) BETWEEN 4 AND 100),
      body TEXT NOT NULL CHECK (length(body) BETWEEN 10 AND 2000),
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

CREATE TABLE users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    , campus TEXT, username TEXT, first_name TEXT, last_name TEXT, favorite_color TEXT, bio TEXT, birth_date TEXT, avatar_data BLOB, avatar_mime TEXT, banner_data BLOB, banner_mime TEXT, role TEXT NOT NULL DEFAULT 'user', faculty TEXT, career TEXT, show_campus INTEGER NOT NULL DEFAULT 1, show_faculty INTEGER NOT NULL DEFAULT 1, show_career INTEGER NOT NULL DEFAULT 1, allow_post_likes INTEGER NOT NULL DEFAULT 1, allow_post_comments INTEGER NOT NULL DEFAULT 1);

CREATE INDEX feed_comments_post ON feed_comments(post_id, created_at);

CREATE INDEX feed_posts_recent ON feed_posts(created_at DESC);

CREATE INDEX marketplace_items_recent ON marketplace_items(created_at DESC);

CREATE INDEX plans_user ON saved_plans(user_id, created_at DESC);

CREATE INDEX reviews_teacher ON reviews(teacher_key, created_at DESC);

CREATE INDEX support_tickets_user ON support_tickets(user_id, created_at DESC);

CREATE UNIQUE INDEX users_username_unique ON users(username) WHERE username IS NOT NULL;
