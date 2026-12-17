import { db } from "@/lib/platform";
export { db };
export type Account = { id: string; name: string; email: string; created_at: string };
export type ReviewRow = { id: string; teacher_key: string; rating: number; body: string; tags: string; created_at: string; author: string; campus: string | null };
export type SavedPlanRow = { id: string; name: string; career: string; period: string; data: string; created_at: string };
export type FeedPostRow = { handle: string | null; avatar_id: string | null; schedule?: number; schedule_data?: string; id: string; body: string; created_at: string; author: string; likes: number; comments: number; views: number; liked: number; allow_post_likes: number; allow_post_comments: number };
export type PersonalNotification = { id: string; kind: "like" | "comment"; actor: string; detail: string; post_id: string; created_at: string };
export type MarketplaceItemRow = { id: string; title: string; description: string; category: string; price: number; campus: string; whatsapp: string; seller: string; user_id: string; created_at: string; photo_count: number };
export type SupportTicketRow = { id: string; subject: string; body: string; status: "open" | "closed"; created_at: string; requester?: string };

const feedSelect = `SELECT feed_posts.id, feed_posts.body, feed_posts.created_at,
  COALESCE(NULLIF(trim(COALESCE(users.first_name,'') || ' ' || COALESCE(users.last_name,'')), ''), users.name) AS author, users.username AS handle, CASE WHEN users.avatar_data IS NOT NULL THEN users.id END AS avatar_id,
  users.allow_post_likes, users.allow_post_comments,
  feed_posts.base_views + (SELECT COUNT(*) FROM feed_views WHERE post_id = feed_posts.id) AS views,
  (SELECT COUNT(*) FROM feed_likes WHERE post_id = feed_posts.id) AS likes,
  (SELECT COUNT(*) FROM feed_comments WHERE post_id = feed_posts.id) AS comments,
  EXISTS(SELECT 1 FROM feed_likes WHERE post_id = feed_posts.id AND user_id = ?) AS liked
  FROM feed_posts JOIN users ON users.id = feed_posts.user_id`;

export async function feedPostsFor(userId: string): Promise<FeedPostRow[]> {
  const [posts, schedules] = await Promise.all([
    db().prepare(`${feedSelect} ORDER BY feed_posts.created_at DESC, feed_posts.rowid DESC LIMIT 30`).all(userId),
    db().prepare(`SELECT 'schedule-' || saved_plans.id AS id, saved_plans.created_at, saved_plans.data AS schedule_data, COALESCE(NULLIF(trim(COALESCE(users.first_name,'') || ' ' || COALESCE(users.last_name,'')), ''), users.name) AS author, users.username AS handle, CASE WHEN users.avatar_data IS NOT NULL THEN users.id END AS avatar_id, 1 AS schedule,
      'Guardó un horario de ' || saved_plans.career AS body FROM saved_plans JOIN users ON users.id = saved_plans.user_id
      ORDER BY saved_plans.created_at DESC, saved_plans.rowid DESC LIMIT 30`).all(),
  ]);
  return ([...posts, ...schedules] as FeedPostRow[]).sort((a,b) => b.created_at.localeCompare(a.created_at)).slice(0,30);
}

export async function feedPostFor(postId: string, userId: string): Promise<FeedPostRow | undefined> {
  return await db().prepare(`${feedSelect} WHERE feed_posts.id = ?`).get(userId, postId) as FeedPostRow | undefined;
}

export async function allReviews(): Promise<ReviewRow[]> {
  return await db().prepare(`SELECT reviews.id, teacher_key, rating, body, tags, reviews.created_at, users.name AS author, users.campus
    FROM reviews JOIN users ON users.id = reviews.user_id ORDER BY reviews.created_at DESC`).all() as ReviewRow[];
}

export async function plansForUser(userId: string): Promise<SavedPlanRow[]> {
  return await db().prepare("SELECT id, name, career, period, data, created_at FROM saved_plans WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 100").all(userId) as SavedPlanRow[];
}

export async function marketplaceItems(): Promise<MarketplaceItemRow[]> {
  return await db().prepare(`SELECT marketplace_items.*, COALESCE(users.username, users.name) AS seller,
    (SELECT COUNT(*) FROM marketplace_photos WHERE item_id = marketplace_items.id) AS photo_count
    FROM marketplace_items JOIN users ON users.id = marketplace_items.user_id
    ORDER BY marketplace_items.created_at DESC, marketplace_items.rowid DESC LIMIT 80`).all() as MarketplaceItemRow[];
}

export async function supportTicketsFor(userId: string): Promise<SupportTicketRow[]> {
  return await db().prepare("SELECT id, subject, body, status, created_at FROM support_tickets WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 50").all(userId) as SupportTicketRow[];
}

export async function allSupportTickets(): Promise<SupportTicketRow[]> {
  return await db().prepare(`SELECT support_tickets.id, subject, body, status, support_tickets.created_at,
    COALESCE(users.username, users.name) AS requester FROM support_tickets JOIN users ON users.id = support_tickets.user_id
    ORDER BY support_tickets.created_at DESC, support_tickets.rowid DESC LIMIT 100`).all() as SupportTicketRow[];
}

export async function personalNotificationsFor(userId: string): Promise<PersonalNotification[]> {
  return await db().prepare(`
    SELECT feed_likes.post_id || ':' || feed_likes.user_id || ':like' AS id, 'like' AS kind,
      COALESCE(actor.username, actor.name) AS actor, substr(feed_posts.body, 1, 110) AS detail,
      feed_posts.id AS post_id, feed_likes.created_at AS created_at
    FROM feed_likes JOIN feed_posts ON feed_posts.id = feed_likes.post_id
      JOIN users AS actor ON actor.id = feed_likes.user_id
    WHERE feed_posts.user_id = ? AND feed_likes.user_id != ? AND feed_likes.created_at IS NOT NULL
    UNION ALL
    SELECT feed_comments.id, 'comment' AS kind, COALESCE(actor.username, actor.name) AS actor,
      substr(feed_comments.body, 1, 110) AS detail, feed_posts.id AS post_id, feed_comments.created_at
    FROM feed_comments JOIN feed_posts ON feed_posts.id = feed_comments.post_id
      JOIN users AS actor ON actor.id = feed_comments.user_id
    WHERE feed_comments.user_id != ? AND (feed_posts.user_id = ? OR EXISTS (
      SELECT 1 FROM feed_likes AS mine WHERE mine.post_id = feed_posts.id AND mine.user_id = ?))
    ORDER BY created_at DESC LIMIT 40
  `).all(userId, userId, userId, userId, userId) as PersonalNotification[];
}
