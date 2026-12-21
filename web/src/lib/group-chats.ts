import { randomUUID } from "node:crypto";
import { db, mediaJsonSelect } from "@/lib/db";
import { areAcceptedFriends, listFriends } from "@/lib/friends";
import { groupPeerId, groupPeerPrefix } from "@/lib/group-peer";

export type ChatGroupInfo = {
  id: string;
  peer: string;
  name: string;
  created_by: string;
  member_count: number;
};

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
}

export async function isGroupMember(groupId: string, userId: string) {
  return Boolean(await db().prepare("SELECT 1 FROM chat_group_members WHERE group_id = ? AND user_id = ?").get(groupId, userId));
}

export async function groupInfoFor(groupId: string, userId: string): Promise<ChatGroupInfo | null> {
  await ensureGroupTables();
  if (!await isGroupMember(groupId, userId)) return null;
  const row = await db().prepare(`SELECT chat_groups.id, chat_groups.name, chat_groups.created_by,
    (SELECT COUNT(*) FROM chat_group_members WHERE group_id = chat_groups.id) AS member_count
    FROM chat_groups WHERE chat_groups.id = ?`).get(groupId) as
    { id: string; name: string; created_by: string; member_count: number } | undefined;
  if (!row) return null;
  return { ...row, peer: groupPeerId(row.id) };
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
  const openerId = randomUUID();
  await db().prepare("INSERT INTO chat_group_messages (id, group_id, sender_id, body) VALUES (?, ?, ?, ?)")
    .run(openerId, id, creatorId, `Creó el grupo “${trimmed}”`);
  return groupInfoFor(id, creatorId);
}

export async function groupThreadsForUser(userId: string) {
  await ensureGroupTables();
  return await db().prepare(`SELECT ? || chat_groups.id AS id,
    chat_groups.name AS name,
    NULL AS avatar_id,
    NULL AS last_active_at,
    messages.sender_id,
    messages.id AS message_id,
    messages.body,
    messages.created_at,
    'group' AS kind,
    ${mediaJsonSelect("message", "messages.id")}
    FROM chat_group_members AS mine
    JOIN chat_groups ON chat_groups.id = mine.group_id
    JOIN chat_group_messages AS messages ON messages.group_id = chat_groups.id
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
    CASE WHEN users.avatar_data IS NOT NULL THEN users.id END AS sender_avatar_id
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
