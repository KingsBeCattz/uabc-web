import { randomUUID } from "node:crypto";
import { db } from "@/lib/platform";
import { userXpSql } from "@/lib/levels";

export type FriendshipRow = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted";
  created_at: string;
  responded_at: string | null;
};

export type FriendListItem = {
  id: string;
  name: string;
  username: string | null;
  avatar_id: string | null;
  friendship_id: string;
  xp: number;
};

export type FriendRequestItem = FriendListItem & {
  requester_id: string;
  addressee_id: string;
  created_at: string;
};

export type FriendSuggestion = {
  id: string;
  name: string;
  username: string | null;
  avatar_id: string | null;
  campus: string | null;
  faculty: string | null;
  xp: number;
};

export type WallPostItem = {
  id: string;
  body: string;
  created_at: string;
  author: { id: string; name: string; username: string | null; avatar_id: string | null };
};

const displayName = `COALESCE(NULLIF(trim(COALESCE(users.first_name,'') || ' ' || COALESCE(users.last_name,'')), ''), users.name)`;
const avatarId = `CASE WHEN users.avatar_data IS NOT NULL THEN users.id END`;

export async function friendshipBetween(a: string, b: string): Promise<FriendshipRow | undefined> {
  return await db().prepare(`SELECT id, requester_id, addressee_id, status, created_at, responded_at
    FROM friendships
    WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)
    LIMIT 1`).get(a, b, b, a) as FriendshipRow | undefined;
}

export async function listFriends(userId: string): Promise<FriendListItem[]> {
  return await db().prepare(`SELECT users.id, ${displayName} AS name, users.username,
    ${avatarId} AS avatar_id, friendships.id AS friendship_id,
    (${userXpSql("users.id")}) AS xp
    FROM friendships
    JOIN users ON users.id = CASE WHEN friendships.requester_id = ? THEN friendships.addressee_id ELSE friendships.requester_id END
    WHERE friendships.status = 'accepted'
      AND (friendships.requester_id = ? OR friendships.addressee_id = ?)
    ORDER BY xp DESC, name COLLATE NOCASE ASC`).all(userId, userId, userId) as FriendListItem[];
}

export async function listFriendRequests(userId: string): Promise<FriendRequestItem[]> {
  return await db().prepare(`SELECT users.id, ${displayName} AS name, users.username,
    ${avatarId} AS avatar_id, friendships.id AS friendship_id,
    friendships.requester_id, friendships.addressee_id, friendships.created_at,
    (${userXpSql("users.id")}) AS xp
    FROM friendships
    JOIN users ON users.id = friendships.requester_id
    WHERE friendships.addressee_id = ? AND friendships.status = 'pending'
    ORDER BY friendships.created_at DESC`).all(userId) as FriendRequestItem[];
}

export async function listOutgoingFriendRequests(userId: string): Promise<FriendRequestItem[]> {
  return await db().prepare(`SELECT users.id, ${displayName} AS name, users.username,
    ${avatarId} AS avatar_id, friendships.id AS friendship_id,
    friendships.requester_id, friendships.addressee_id, friendships.created_at,
    (${userXpSql("users.id")}) AS xp
    FROM friendships
    JOIN users ON users.id = friendships.addressee_id
    WHERE friendships.requester_id = ? AND friendships.status = 'pending'
    ORDER BY friendships.created_at DESC`).all(userId) as FriendRequestItem[];
}

export async function listFriendSuggestions(userId: string, limit = 5, excludeIds: string[] = []): Promise<FriendSuggestion[]> {
  const capped = Math.min(Math.max(1, Math.floor(limit) || 5), 24);
  const excluded = [...new Set(excludeIds.filter(Boolean))].slice(0, 40);
  const excludeClause = excluded.length ? `AND users.id NOT IN (${excluded.map(() => "?").join(",")})` : "";
  return await db().prepare(`SELECT users.id, ${displayName} AS name, users.username,
    ${avatarId} AS avatar_id, users.campus, users.faculty,
    (${userXpSql("users.id")}) AS xp
    FROM users
    LEFT JOIN users AS me ON me.id = ?
    WHERE users.id != ?
      AND NOT EXISTS (
        SELECT 1 FROM friendships
        WHERE (friendships.requester_id = ? AND friendships.addressee_id = users.id)
           OR (friendships.addressee_id = ? AND friendships.requester_id = users.id)
      )
      ${excludeClause}
    ORDER BY
      CASE WHEN me.campus IS NOT NULL AND users.campus = me.campus THEN 0 ELSE 1 END,
      CASE WHEN me.faculty IS NOT NULL AND users.faculty = me.faculty THEN 0 ELSE 1 END,
      RANDOM()
    LIMIT ?`).all(userId, userId, userId, userId, ...excluded, capped) as FriendSuggestion[];
}

export async function createFriendRequest(requesterId: string, addresseeId: string): Promise<FriendshipRow> {
  if (!requesterId || !addresseeId || requesterId === addresseeId) {
    throw Object.assign(new Error("Solicitud inválida."), { status: 400 });
  }
  const addressee = await db().prepare("SELECT id FROM users WHERE id = ?").get(addresseeId);
  if (!addressee) throw Object.assign(new Error("Usuario no encontrado."), { status: 404 });
  const existing = await friendshipBetween(requesterId, addresseeId);
  if (existing) throw Object.assign(new Error("Ya existe una solicitud o amistad."), { status: 409 });
  const id = randomUUID();
  try {
    await db().prepare(`INSERT INTO friendships (id, requester_id, addressee_id, status)
      VALUES (?, ?, ?, 'pending')`).run(id, requesterId, addresseeId);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/unique|constraint/i.test(message)) {
      throw Object.assign(new Error("Ya existe una solicitud o amistad."), { status: 409 });
    }
    throw error;
  }
  return await db().prepare(`SELECT id, requester_id, addressee_id, status, created_at, responded_at
    FROM friendships WHERE id = ?`).get(id) as FriendshipRow;
}

export async function respondFriendRequest(id: string, userId: string, accept: boolean): Promise<FriendshipRow | null> {
  const friendship = await db().prepare(`SELECT id, requester_id, addressee_id, status, created_at, responded_at
    FROM friendships WHERE id = ?`).get(id) as FriendshipRow | undefined;
  if (!friendship) throw Object.assign(new Error("Solicitud no encontrada."), { status: 404 });
  if (friendship.requester_id !== userId && friendship.addressee_id !== userId) {
    throw Object.assign(new Error("No puedes modificar esta solicitud."), { status: 403 });
  }

  if (accept) {
    if (friendship.status !== "pending") {
      throw Object.assign(new Error("La solicitud ya no está pendiente."), { status: 409 });
    }
    if (friendship.addressee_id !== userId) {
      throw Object.assign(new Error("Solo quien recibe la solicitud puede aceptarla."), { status: 403 });
    }
    await db().prepare(`UPDATE friendships SET status = 'accepted', responded_at = CURRENT_TIMESTAMP
      WHERE id = ? AND status = 'pending'`).run(id);
    return await db().prepare(`SELECT id, requester_id, addressee_id, status, created_at, responded_at
      FROM friendships WHERE id = ?`).get(id) as FriendshipRow;
  }

  if (friendship.status === "pending" || friendship.status === "accepted") {
    await db().prepare("DELETE FROM friendships WHERE id = ?").run(id);
    return null;
  }
  throw Object.assign(new Error("No se puede actualizar esta solicitud."), { status: 409 });
}

export async function areAcceptedFriends(a: string, b: string): Promise<boolean> {
  const row = await friendshipBetween(a, b);
  return row?.status === "accepted";
}

export async function listWallPosts(wallUserId: string, viewerId: string): Promise<WallPostItem[]> {
  const isOwner = wallUserId === viewerId;
  const canRead = isOwner || await areAcceptedFriends(wallUserId, viewerId);
  if (!canRead) return [];

  const rows = await db().prepare(`SELECT wall_posts.id, wall_posts.body, wall_posts.created_at,
    wall_posts.author_id AS author_id,
    COALESCE(NULLIF(trim(COALESCE(author.first_name,'') || ' ' || COALESCE(author.last_name,'')), ''), author.name) AS author_name,
    author.username AS author_username,
    CASE WHEN author.avatar_data IS NOT NULL THEN author.id END AS author_avatar_id
    FROM wall_posts
    JOIN users AS author ON author.id = wall_posts.author_id
    WHERE wall_posts.wall_user_id = ?
    ORDER BY wall_posts.created_at DESC, wall_posts.rowid DESC
    LIMIT 100`).all(wallUserId) as {
    id: string;
    body: string;
    created_at: string;
    author_id: string;
    author_name: string;
    author_username: string | null;
    author_avatar_id: string | null;
  }[];
  return rows.map((row) => ({
    id: row.id,
    body: row.body,
    created_at: row.created_at,
    author: { id: row.author_id, name: row.author_name, username: row.author_username, avatar_id: row.author_avatar_id },
  }));
}

export async function createWallPost(wallUserId: string, authorId: string, body: string): Promise<WallPostItem> {
  const trimmed = body.trim();
  if (trimmed.length < 1 || trimmed.length > 1000) {
    throw Object.assign(new Error("Escribe un mensaje de 1 a 1000 caracteres."), { status: 400 });
  }
  const wallUser = await db().prepare("SELECT id FROM users WHERE id = ?").get(wallUserId);
  if (!wallUser) throw Object.assign(new Error("Usuario no encontrado."), { status: 404 });
  const isOwner = wallUserId === authorId;
  if (!isOwner && !await areAcceptedFriends(wallUserId, authorId)) {
    throw Object.assign(new Error("Solo amigos pueden publicar en este muro."), { status: 403 });
  }
  const id = randomUUID();
  await db().prepare(`INSERT INTO wall_posts (id, wall_user_id, author_id, body) VALUES (?, ?, ?, ?)`)
    .run(id, wallUserId, authorId, trimmed);
  const author = await db().prepare(`SELECT id,
    COALESCE(NULLIF(trim(COALESCE(first_name,'') || ' ' || COALESCE(last_name,'')), ''), name) AS name,
    username, CASE WHEN avatar_data IS NOT NULL THEN id END AS avatar_id FROM users WHERE id = ?`).get(authorId) as { id: string; name: string; username: string | null; avatar_id: string | null };
  const created = await db().prepare("SELECT created_at FROM wall_posts WHERE id = ?").get(id) as { created_at: string };
  return { id, body: trimmed, created_at: created.created_at, author };
}

export async function deleteWallPost(id: string, userId: string): Promise<boolean> {
  const post = await db().prepare("SELECT id, wall_user_id, author_id FROM wall_posts WHERE id = ?")
    .get(id) as { id: string; wall_user_id: string; author_id: string } | undefined;
  if (!post) throw Object.assign(new Error("Publicación no encontrada."), { status: 404 });
  if (post.author_id !== userId && post.wall_user_id !== userId) {
    throw Object.assign(new Error("No puedes eliminar esta publicación."), { status: 403 });
  }
  await db().prepare("DELETE FROM wall_posts WHERE id = ?").run(id);
  return true;
}
