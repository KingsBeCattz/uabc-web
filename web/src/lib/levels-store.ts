import { db } from "@/lib/db";
import { summarizeXp, type LevelSummary, userXpSql } from "@/lib/levels";

export async function levelForUser(userId: string): Promise<LevelSummary> {
  const row = await db().prepare(`SELECT (${userXpSql("users.id")}) AS xp FROM users WHERE users.id = ?`).get(userId) as { xp: number } | undefined;
  return summarizeXp(row?.xp ?? 0);
}

export async function awardAppXp(userId: string, eventKey: string, xp: number) {
  const inserted = await db().prepare("INSERT OR IGNORE INTO xp_awards (event_key, user_id, xp) VALUES (?, ?, ?)").run(eventKey, userId, xp) as { changes?: number };
  return Boolean(inserted.changes);
}
