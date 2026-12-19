export const XP = { post: 40, schedule: 40, comment: 40, review: 120 } as const;

export function xpForLevel(level: number) {
  return 50 * level * (level + 1);
}

export function levelFromXp(xp: number) {
  return Math.floor((Math.sqrt(1 + 4 * Math.max(0, xp) / 50) - 1) / 2);
}

export function levelTone(level: number) {
  if (level < 2) return "starter";
  if (level < 5) return "teal";
  if (level < 8) return "violet";
  if (level < 14) return "pink";
  if (level < 20) return "holo";
  if (level < 26) return "crimson";
  if (level < 32) return "gold";
  return "legend";
}

export type LevelSummary = { xp: number; level: number; current: number; next: number; progress: number; tone: string };

export function summarizeXp(xp: number): LevelSummary {
  const level = levelFromXp(xp);
  const current = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { xp, level, current, next, progress: (xp - current) / (next - current), tone: levelTone(level) };
}

export const userXpSql = (userIdSql: string) => `COALESCE((SELECT SUM(xp) FROM xp_awards WHERE user_id = ${userIdSql}), 0)
  + COALESCE((SELECT discord_levels.xp FROM discord_links JOIN discord_levels ON discord_levels.discord_id = discord_links.discord_id
    WHERE discord_links.user_id = ${userIdSql}), 0)`;

