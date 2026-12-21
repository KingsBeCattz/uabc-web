import { randomUUID } from "node:crypto";
import { db, mediaJsonSelect } from "@/lib/db";
import { areAcceptedFriends, listFriends } from "@/lib/friends";
import { groupPeerId, groupPeerPrefix } from "@/lib/group-peer";
import { deleteMedia, storeMedia } from "@/lib/platform";

export type ChatGroupInfo = {
  id: string;
  peer: string;
  name: string;
  created_by: string;
  member_count: number;
  has_avatar: number;
};

export type ChatGroupMember = {
  id: string;
  name: string;
  username: string | null;
  avatar_id: string | null;
  is_owner: number;
};

const displayName = `COALESCE(NULLIF(trim(COALESCE(users.first_name,'') || ' ' || COALESCE(users.last_name,'')), ''), users.name)`;
const avatarId = `CASE WHEN users.avatar_data IS NOT NULL THEN users.id END`;

export async function ensureGroupTables() {
  await db().prepare(`CREATE TABLE IF NOT EXISTS chat_groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 60),
    created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
  await db().prepare(`CREATE TABLE IF NOT EXISTS chat_group_members (
    group_id TEXT NOT NULL REFERENCES chat_groups(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (group_id, user_id)
  )`).run();
  await db().prepare("CREATE INDEX IF NOT EXISTS chat_group_members_user ON chat_group_members(user_id, joined_at DESC)").run();
  await db().prepare(`CREATE TABLE IF NOT EXISTS chat_group_messages (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL REFERENCES chat_groups(id) ON DELETE CASCADE,
    sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
  await db().prepare("CREATE INDEX IF NOT EXISTS chat_group_messages_group ON chat_group_messages(group_id, created_at DESC, id DESC)").run();
  const columns = new Set((await db().prepare("PRAGMA table_info(chat_groups)").all() as { name: string }[]).map((column) => column.name));
  if (!columns.has("avatar_data")) await db().prepare("ALTER TABLE chat_groups ADD COLUMN avatar_data BLOB").run();
  if (!columns.has("avatar_mime")) await db().prepare("ALTER TABLE chat_groups ADD COLUMN avatar_mime TEXT").run();
  const messageColumns = new Set((await db().prepare("PRAGMA table_info(chat_group_messages)").all() as { name: string }[]).map((column) => column.name));
  if (!messageColumns.has("is_system")) await db().prepare("ALTER TABLE chat_group_messages ADD COLUMN is_system INTEGER NOT NULL DEFAULT 0").run();
}

async function postSystemMessage(groupId: string, senderId: string, body: string) {
  await db().prepare("INSERT INTO chat_group_messages (id, group_id, sender_id, body, is_system) VALUES (?, ?, ?, ?, 1)")
    .run(randomUUID(), groupId, senderId, body);
}

export async function isGroupMember(groupId: string, userId: string) {
  return Boolean(await db().prepare("SELECT 1 FROM chat_group_members WHERE group_id = ? AND user_id = ?").get(groupId, userId));
}

export async function groupInfoFor(groupId: string, userId: string): Promise<ChatGroupInfo | null> {
  await ensureGroupTables();
  if (!await isGroupMember(groupId, userId)) return null;
  const row = await db().prepare(`SELECT chat_groups.id, chat_groups.name, chat_groups.created_by,
    (SELECT COUNT(*) FROM chat_group_members WHERE group_id = chat_groups.id) AS member_count,
    CASE WHEN chat_groups.avatar_data IS NOT NULL THEN 1 ELSE 0 END AS has_avatar
    FROM chat_groups WHERE chat_groups.id = ?`).get(groupId) as
    { id: string; name: string; created_by: string; member_count: number; has_avatar: number } | undefined;
  if (!row) return null;
  return { ...row, peer: groupPeerId(row.id) };
}

export async function listGroupMembers(groupId: string, userId: string): Promise<ChatGroupMember[] | null> {
  await ensureGroupTables();
  if (!await isGroupMember(groupId, userId)) return null;
  return await db().prepare(`SELECT users.id, ${displayName} AS name, users.username, ${avatarId} AS avatar_id,
    CASE WHEN users.id = chat_groups.created_by THEN 1 ELSE 0 END AS is_owner
    FROM chat_group_members
    JOIN chat_groups ON chat_groups.id = chat_group_members.group_id
    JOIN users ON users.id = chat_group_members.user_id
    WHERE chat_group_members.group_id = ?
    ORDER BY is_owner DESC, name COLLATE NOCASE ASC`).all(groupId) as ChatGroupMember[];
}

export async function createGroupChat(creatorId: string, name: string, memberIds: string[]) {
  await ensureGroupTables();
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 60) throw new Error("El nombre del grupo debe tener entre 1 y 60 caracteres.");
  const unique = [...new Set(memberIds.filter((id) => id && id !== creatorId))];
  if (unique.length < 1 || unique.length > 20) throw new Error("Invita de 1 a 20 amigos al grupo.");
  for (const memberId of unique) {
    if (!await areAcceptedFriends(creatorId, memberId)) throw new Error("Solo puedes agregar amigos al grupo.");
  }
  const id = randomUUID();
  const members = [creatorId, ...unique];
  await db().prepare("INSERT INTO chat_groups (id, name, created_by) VALUES (?, ?, ?)").run(id, trimmed, creatorId);
  for (const memberId of members) {
    await db().prepare("INSERT INTO chat_group_members (group_id, user_id) VALUES (?, ?)").run(id, memberId);
  }
  await postSystemMessage(id, creatorId, `Creó el grupo “${trimmed}”`);
  return groupInfoFor(id, creatorId);
}

async function requireOwner(groupId: string, userId: string) {
  const group = await db().prepare("SELECT id, created_by, name FROM chat_groups WHERE id = ?").get(groupId) as
    { id: string; created_by: string; name: string } | undefined;
  if (!group) throw Object.assign(new Error("Grupo no encontrado."), { status: 404 });
  if (group.created_by !== userId) throw Object.assign(new Error("Solo quien creó el grupo puede hacer esto."), { status: 403 });
  if (!await isGroupMember(groupId, userId)) throw Object.assign(new Error("No perteneces a este grupo."), { status: 403 });
  return group;
}

export async function renameGroupChat(groupId: string, userId: string, name: string) {
  await ensureGroupTables();
  const group = await requireOwner(groupId, userId);
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 60) throw new Error("El nombre del grupo debe tener entre 1 y 60 caracteres.");
  if (trimmed === group.name) return groupInfoFor(groupId, userId);
  await db().prepare("UPDATE chat_groups SET name = ? WHERE id = ?").run(trimmed, groupId);
  await postSystemMessage(groupId, userId, `Cambió el nombre del grupo a “${trimmed}”`);
  return groupInfoFor(groupId, userId);
}

export async function setGroupAvatar(groupId: string, userId: string, data: Buffer, mime: string) {
  await ensureGroupTables();
  await requireOwner(groupId, userId);
  const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
  if (!allowed.has(mime) || data.length < 1 || data.length > 5_000_000) {
    throw new Error("Usa una foto JPG, PNG o WebP de hasta 5 MB.");
  }
  const old = await db().prepare("SELECT avatar_data FROM chat_groups WHERE id = ?").get(groupId) as { avatar_data: Buffer | string | null } | undefined;
  const stored = await storeMedia(data);
  await db().prepare("UPDATE chat_groups SET avatar_data = ?, avatar_mime = ? WHERE id = ?").run(stored, mime, groupId);
  await deleteMedia(old?.avatar_data ?? null);
  await postSystemMessage(groupId, userId, "Actualizó la foto del grupo");
  return groupInfoFor(groupId, userId);
}

export async function clearGroupAvatar(groupId: string, userId: string) {
  await ensureGroupTables();
  await requireOwner(groupId, userId);
  const old = await db().prepare("SELECT avatar_data FROM chat_groups WHERE id = ?").get(groupId) as { avatar_data: Buffer | string | null } | undefined;
  await db().prepare("UPDATE chat_groups SET avatar_data = NULL, avatar_mime = NULL WHERE id = ?").run(groupId);
  await deleteMedia(old?.avatar_data ?? null);
  return groupInfoFor(groupId, userId);
}

export async function addGroupMembers(groupId: string, userId: string, memberIds: string[]) {
  await ensureGroupTables();
  await requireOwner(groupId, userId);
  const unique = [...new Set(memberIds.filter((id) => id && id !== userId))];
  if (!unique.length) throw new Error("Elige al menos un amigo.");
  const current = await db().prepare("SELECT COUNT(*) AS count FROM chat_group_members WHERE group_id = ?").get(groupId) as { count: number };
  if (current.count + unique.length > 21) throw new Error("El grupo puede tener hasta 21 miembros.");
  const added: string[] = [];
  for (const memberId of unique) {
    if (await isGroupMember(groupId, memberId)) continue;
    if (!await areAcceptedFriends(userId, memberId)) throw new Error("Solo puedes agregar amigos al grupo.");
    await db().prepare("INSERT INTO chat_group_members (group_id, user_id) VALUES (?, ?)").run(groupId, memberId);
    added.push(memberId);
  }
  if (added.length) {
    await postSystemMessage(groupId, userId, added.length === 1 ? "Agregó a un miembro al grupo" : `Agregó a ${added.length} miembros al grupo`);
  }
  return groupInfoFor(groupId, userId);
}

export async function removeGroupMember(groupId: string, userId: string, memberId: string) {
  await ensureGroupTables();
  await requireOwner(groupId, userId);
  if (memberId === userId) throw new Error("Usa salir del grupo para irte tú.");
  if (!await isGroupMember(groupId, memberId)) throw new Error("Esa persona no está en el grupo.");
  await db().prepare("DELETE FROM chat_group_members WHERE group_id = ? AND user_id = ?").run(groupId, memberId);
  await postSystemMessage(groupId, userId, "Eliminó a un miembro del grupo");
  return groupInfoFor(groupId, userId);
}

export async function leaveGroupChat(groupId: string, userId: string) {
  await ensureGroupTables();
  if (!await isGroupMember(groupId, userId)) throw Object.assign(new Error("No perteneces a este grupo."), { status: 404 });
  const group = await db().prepare("SELECT created_by FROM chat_groups WHERE id = ?").get(groupId) as { created_by: string } | undefined;
  if (!group) throw Object.assign(new Error("Grupo no encontrado."), { status: 404 });
  const members = await db().prepare("SELECT user_id FROM chat_group_members WHERE group_id = ?").all(groupId) as { user_id: string }[];
  if (members.length <= 1) {
    const avatar = await db().prepare("SELECT avatar_data FROM chat_groups WHERE id = ?").get(groupId) as { avatar_data: Buffer | string | null } | undefined;
    await db().prepare("DELETE FROM chat_groups WHERE id = ?").run(groupId);
    await deleteMedia(avatar?.avatar_data ?? null);
    return { left: true, deleted: true };
  }
  await db().prepare("DELETE FROM chat_group_members WHERE group_id = ? AND user_id = ?").run(groupId, userId);
  if (group.created_by === userId) {
    const nextOwner = await db().prepare("SELECT user_id FROM chat_group_members WHERE group_id = ? ORDER BY joined_at ASC, user_id ASC LIMIT 1")
      .get(groupId) as { user_id: string };
    await db().prepare("UPDATE chat_groups SET created_by = ? WHERE id = ?").run(nextOwner.user_id, groupId);
  }
  await postSystemMessage(groupId, userId, "Salió del grupo");
  return { left: true, deleted: false };
}

export async function groupThreadsForUser(userId: string) {
  await ensureGroupTables();
  return await db().prepare(`SELECT ? || chat_groups.id AS id,
    chat_groups.name AS name,
    CASE WHEN chat_groups.avatar_data IS NOT NULL THEN chat_groups.id END AS avatar_id,
    sender.last_active_at AS last_active_at,
    messages.sender_id,
    messages.id AS message_id,
    messages.body,
    messages.created_at,
    'group' AS kind,
    ${displayName.replaceAll("users.", "sender.")} AS sender_name,
    ${mediaJsonSelect("message", "messages.id")}
    FROM chat_group_members AS mine
    JOIN chat_groups ON chat_groups.id = mine.group_id
    JOIN chat_group_messages AS messages ON messages.group_id = chat_groups.id
    JOIN users AS sender ON sender.id = messages.sender_id
    WHERE mine.user_id = ?
      AND messages.id = (
        SELECT latest.id FROM chat_group_messages AS latest
        WHERE latest.group_id = chat_groups.id
        ORDER BY latest.created_at DESC, latest.id DESC
        LIMIT 1
      )
    ORDER BY messages.created_at DESC, messages.id DESC
    LIMIT 50`).all(groupPeerPrefix, userId) as {
    id: string;
    name: string;
    avatar_id: string | null;
    last_active_at: string | null;
    sender_id: string;
    message_id: string;
    body: string;
    created_at: string;
    kind: "group";
    sender_name: string | null;
    media_json?: string;
  }[];
}

export async function groupMessagesFor(groupId: string, userId: string) {
  await ensureGroupTables();
  if (!await isGroupMember(groupId, userId)) return null;
  return await db().prepare(`SELECT chat_group_messages.id, chat_group_messages.sender_id, chat_group_messages.body,
    chat_group_messages.created_at, NULL AS read_at,
    ${mediaJsonSelect("message", "chat_group_messages.id")},
    COALESCE(NULLIF(trim(COALESCE(users.first_name, '') || ' ' || COALESCE(users.last_name, '')), ''), users.name) AS sender_name,
    CASE WHEN users.avatar_data IS NOT NULL THEN users.id END AS sender_avatar_id,
    users.favorite_color AS sender_favorite_color,
    CASE WHEN COALESCE(chat_group_messages.is_system, 0) = 1
      OR chat_group_messages.body GLOB 'Creó el grupo *'
      OR chat_group_messages.body GLOB 'Cambió el nombre del grupo *'
      OR chat_group_messages.body = 'Actualizó la foto del grupo'
      OR chat_group_messages.body GLOB 'Agregó a * miembro* al grupo'
      OR chat_group_messages.body = 'Eliminó a un miembro del grupo'
      OR chat_group_messages.body = 'Salió del grupo'
      THEN 1 ELSE 0 END AS is_system
    FROM chat_group_messages
    JOIN users ON users.id = chat_group_messages.sender_id
    WHERE chat_group_messages.group_id = ?
    ORDER BY chat_group_messages.created_at ASC, chat_group_messages.id ASC
    LIMIT 200`).all(groupId);
}

export async function postGroupMessage(groupId: string, senderId: string, body: string) {
  await ensureGroupTables();
  if (!await isGroupMember(groupId, senderId)) throw new Error("No perteneces a este grupo.");
  const id = randomUUID();
  await db().prepare("INSERT INTO chat_group_messages (id, group_id, sender_id, body) VALUES (?, ?, ?, ?)")
    .run(id, groupId, senderId, body);
  return id;
}

export async function friendsForGroupPicker(userId: string) {
  return listFriends(userId);
}

export async function groupAvatarFor(groupId: string, userId: string) {
  await ensureGroupTables();
  if (!await isGroupMember(groupId, userId)) return null;
  return await db().prepare("SELECT avatar_data, avatar_mime FROM chat_groups WHERE id = ?").get(groupId) as
    { avatar_data: Buffer | null; avatar_mime: string | null } | undefined;
}
