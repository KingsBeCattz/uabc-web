import { db } from "@/lib/platform";
import { userXpSql } from "@/lib/levels";
export { db };
export type Account = { id: string; name: string; email: string; created_at: string };
export type ReviewRow = { id: string; teacher_key: string; rating: number; body: string; tags: string; created_at: string; author: string; campus: string | null };
export type SavedPlanRow = { id: string; name: string; career: string; period: string; data: string; created_at: string };
export type FeedPollOption = { id: string; label: string; position: number; votes: number };
export type FeedPoll = { options: FeedPollOption[]; totalVotes: number; votedOptionId: string | null };
export type FeedPostRow = { user_id: string; public_number: number; handle: string | null; avatar_id: string | null; author_xp: number; favorite_color: string | null; schedule?: number; schedule_data?: string; id: string; body: string; media_json: string; created_at: string; author: string; likes: number; comments: number; views: number; liked: number; pinned: number; staff_pinned: number; staff_pinned_until: string | null; allow_post_likes: number; allow_post_comments: number; poll?: FeedPoll | null };
export type PersonalNotification = { id: string; kind: "like" | "comment" | "reply" | "mention" | "friend_request"; actor: string; detail: string; post_id: string; comment_id: string | null; preview_media_id: string | null; actor_id: string | null; actor_avatar_id: string | null; created_at: string };
export type MarketplaceItemRow = { id: string; title: string; description: string; category: string; price: number; campus: string; whatsapp: string; seller: string; user_id: string; created_at: string; photo_count: number };
export type SupportTicketRow = {
  id: string;
  ticket_number: number;
  subject: string;
  body: string;
  status: "open" | "closed";
  created_at: string;
  requester?: string;
  requester_id?: string;
};

export const mediaJsonSelect = (ownerType: "post" | "comment" | "message", idColumn: string) =>
  `(SELECT COALESCE(json_group_array(json_object('id', id, 'filename', filename, 'mime', mime, 'size', size)), '[]') FROM media_attachments WHERE owner_type = '${ownerType}' AND owner_id = ${idColumn} ORDER BY position) AS media_json`;

const feedSelect = `SELECT feed_posts.id, post_public_ids.number AS public_number, feed_posts.user_id, feed_posts.body, feed_posts.created_at, saved_plans.data AS schedule_data,
  ${mediaJsonSelect("post", "feed_posts.id")},
  CASE WHEN saved_plans.id IS NOT NULL THEN 1 ELSE 0 END AS schedule,
  CASE WHEN feed_posts.pinned_at IS NOT NULL THEN 1 ELSE 0 END AS pinned,
  CASE WHEN feed_posts.staff_pinned_until IS NOT NULL AND feed_posts.staff_pinned_until > ? THEN 1 ELSE 0 END AS staff_pinned,
  CASE WHEN feed_posts.staff_pinned_until IS NOT NULL AND feed_posts.staff_pinned_until > ? THEN feed_posts.staff_pinned_until ELSE NULL END AS staff_pinned_until,
  COALESCE(NULLIF(trim(COALESCE(users.first_name,'') || ' ' || COALESCE(users.last_name,'')), ''), users.name) AS author, users.username AS handle, CASE WHEN users.avatar_data IS NOT NULL THEN users.id END AS avatar_id,
  (${userXpSql("users.id")}) AS author_xp,
  users.favorite_color,
  users.allow_post_likes, users.allow_post_comments,
  feed_posts.base_views + (SELECT COUNT(*) FROM feed_views WHERE post_id = feed_posts.id) AS views,
  (SELECT COUNT(*) FROM feed_likes WHERE post_id = feed_posts.id) AS likes,
  (SELECT COUNT(*) FROM feed_comments WHERE post_id = feed_posts.id) AS comments,
  EXISTS(SELECT 1 FROM feed_likes WHERE post_id = feed_posts.id AND user_id = ?) AS liked
  FROM feed_posts JOIN users ON users.id = feed_posts.user_id
  JOIN post_public_ids ON post_public_ids.post_id = feed_posts.id
  LEFT JOIN saved_plans ON saved_plans.id = feed_posts.schedule_id`;

function feedNow() {
  return new Date().toISOString();
}

function normalizeSchedulePost(post: FeedPostRow): FeedPostRow {
  if (!post.schedule) return post;
  const phrase = "un horario de ";
  const start = post.body.indexOf(phrase);
  return start < 0 ? post : { ...post, body: `Guardó ${post.body.slice(start)}` };
}

export async function pollForPost(postId: string, userId: string): Promise<FeedPoll | null> {
  const options = await db().prepare(`SELECT feed_poll_options.id, feed_poll_options.label, feed_poll_options.position,
    (SELECT COUNT(*) FROM feed_poll_votes WHERE option_id = feed_poll_options.id) AS votes
    FROM feed_poll_options WHERE post_id = ? ORDER BY position`).all(postId) as Array<{ id: string; label: string; position: number; votes: number }>;
  if (!options.length) return null;
  const vote = await db().prepare("SELECT option_id FROM feed_poll_votes WHERE post_id = ? AND user_id = ?")
    .get(postId, userId) as { option_id: string } | undefined;
  const mapped = options.map((option) => ({ id: option.id, label: option.label, position: option.position, votes: Number(option.votes) }));
  return { options: mapped, totalVotes: mapped.reduce((sum, option) => sum + option.votes, 0), votedOptionId: vote?.option_id ?? null };
}

async function attachPolls(posts: FeedPostRow[], userId: string): Promise<FeedPostRow[]> {
  if (!posts.length) return posts.map((post) => ({ ...post, poll: post.poll ?? null }));
  const ids = posts.map((post) => post.id);
  const placeholders = ids.map(() => "?").join(",");
  const options = await db().prepare(`SELECT feed_poll_options.id, feed_poll_options.post_id, feed_poll_options.label, feed_poll_options.position,
    (SELECT COUNT(*) FROM feed_poll_votes WHERE option_id = feed_poll_options.id) AS votes
    FROM feed_poll_options WHERE post_id IN (${placeholders}) ORDER BY position`).all(...ids) as Array<{ id: string; post_id: string; label: string; position: number; votes: number }>;
  const votes = await db().prepare(`SELECT post_id, option_id FROM feed_poll_votes WHERE user_id = ? AND post_id IN (${placeholders})`)
    .all(userId, ...ids) as Array<{ post_id: string; option_id: string }>;
  const voteByPost = new Map(votes.map((vote) => [vote.post_id, vote.option_id]));
  const optionsByPost = new Map<string, FeedPollOption[]>();
  for (const option of options) {
    const list = optionsByPost.get(option.post_id) ?? [];
    list.push({ id: option.id, label: option.label, position: option.position, votes: Number(option.votes) });
    optionsByPost.set(option.post_id, list);
  }
  return posts.map((post) => {
    const pollOptions = optionsByPost.get(post.id);
    if (!pollOptions?.length) return { ...post, poll: null };
    return {
      ...post,
      poll: {
        options: pollOptions,
        totalVotes: pollOptions.reduce((sum, option) => sum + option.votes, 0),
        votedOptionId: voteByPost.get(post.id) ?? null,
      },
    };
  });
}

export async function feedPostsPageFor(userId: string, beforeId?: string): Promise<{ posts: FeedPostRow[]; hasMore: boolean }> {
  const now = feedNow();
  const cursor = beforeId ? "WHERE (feed_posts.created_at, feed_posts.rowid) < (SELECT created_at, rowid FROM feed_posts WHERE id = ?)" : "";
  const order = `ORDER BY CASE WHEN feed_posts.staff_pinned_until IS NOT NULL AND feed_posts.staff_pinned_until > ? THEN 0 ELSE 1 END, feed_posts.staff_pinned_at DESC, feed_posts.created_at DESC, feed_posts.rowid DESC LIMIT 31`;
  const rows = await db().prepare(`${feedSelect} ${cursor} ${order}`).all(...(beforeId ? [now, now, userId, beforeId, now] : [now, now, userId, now])) as FeedPostRow[];
  const posts = await attachPolls(rows.slice(0, 30).map(normalizeSchedulePost), userId);
  return { posts, hasMore: rows.length > 30 };
}

export async function feedPostsFor(userId: string): Promise<FeedPostRow[]> {
  return (await feedPostsPageFor(userId)).posts;
}

export async function feedPostFor(postId: string, userId: string): Promise<FeedPostRow | undefined> {
  const now = feedNow();
  const post = await db().prepare(`${feedSelect} WHERE feed_posts.id = ?`).get(now, now, userId, postId) as FeedPostRow | undefined;
  if (!post) return undefined;
  const [withPoll] = await attachPolls([normalizeSchedulePost(post)], userId);
  return withPoll;
}

export async function feedPostsByAuthor(authorId: string, viewerId: string, limit = 40): Promise<FeedPostRow[]> {
  const now = feedNow();
  const rows = await db().prepare(`${feedSelect} WHERE feed_posts.user_id = ? ORDER BY CASE WHEN feed_posts.pinned_at IS NOT NULL THEN 0 ELSE 1 END, feed_posts.pinned_at DESC, feed_posts.created_at DESC, feed_posts.rowid DESC LIMIT ?`)
    .all(now, now, viewerId, authorId, limit) as FeedPostRow[];
  return attachPolls(rows.map(normalizeSchedulePost), viewerId);
}

export type ProfileReplyRow = {
  id: string;
  created_at: string;
  post: FeedPostRow;
};

export async function feedRepliesByAuthor(authorId: string, viewerId: string, limit = 40): Promise<ProfileReplyRow[]> {
  const now = feedNow();
  const rows = await db().prepare(`SELECT feed_comments.id AS reply_id, feed_comments.created_at AS reply_created_at,
    feed_posts.id, post_public_ids.number AS public_number, feed_posts.user_id, feed_posts.body, feed_posts.created_at, saved_plans.data AS schedule_data,
    ${mediaJsonSelect("post", "feed_posts.id")},
    CASE WHEN saved_plans.id IS NOT NULL THEN 1 ELSE 0 END AS schedule,
    CASE WHEN feed_posts.pinned_at IS NOT NULL THEN 1 ELSE 0 END AS pinned,
    CASE WHEN feed_posts.staff_pinned_until IS NOT NULL AND feed_posts.staff_pinned_until > ? THEN 1 ELSE 0 END AS staff_pinned,
    CASE WHEN feed_posts.staff_pinned_until IS NOT NULL AND feed_posts.staff_pinned_until > ? THEN feed_posts.staff_pinned_until ELSE NULL END AS staff_pinned_until,
    COALESCE(NULLIF(trim(COALESCE(users.first_name,'') || ' ' || COALESCE(users.last_name,'')), ''), users.name) AS author, users.username AS handle, CASE WHEN users.avatar_data IS NOT NULL THEN users.id END AS avatar_id,
    (${userXpSql("users.id")}) AS author_xp,
    users.favorite_color,
    users.allow_post_likes, users.allow_post_comments,
    feed_posts.base_views + (SELECT COUNT(*) FROM feed_views WHERE post_id = feed_posts.id) AS views,
    (SELECT COUNT(*) FROM feed_likes WHERE post_id = feed_posts.id) AS likes,
    (SELECT COUNT(*) FROM feed_comments WHERE post_id = feed_posts.id) AS comments,
    EXISTS(SELECT 1 FROM feed_likes WHERE post_id = feed_posts.id AND user_id = ?) AS liked
    FROM feed_comments
    JOIN feed_posts ON feed_posts.id = feed_comments.post_id
    JOIN post_public_ids ON post_public_ids.post_id = feed_posts.id
    JOIN users ON users.id = feed_posts.user_id
    LEFT JOIN saved_plans ON saved_plans.id = feed_posts.schedule_id
    WHERE feed_comments.user_id = ?
    ORDER BY feed_comments.created_at DESC, feed_comments.rowid DESC
    LIMIT ?`).all(now, now, viewerId, authorId, limit) as Array<FeedPostRow & { reply_id: string; reply_created_at: string }>;

  const normalized = rows.map(({ reply_id, reply_created_at, ...post }) => ({
    id: reply_id,
    created_at: reply_created_at,
    post: normalizeSchedulePost(post),
  }));
  const withPolls = await attachPolls(normalized.map((row) => row.post), viewerId);
  return normalized.map((row, index) => ({ ...row, post: withPolls[index] }));
}

export async function profileStatsFor(userId: string): Promise<{ replies: number; reviews: number; likesReceived: number }> {
  const replies = await db().prepare("SELECT COUNT(*) AS count FROM feed_comments WHERE user_id = ?").get(userId) as { count: number };
  const reviews = await db().prepare("SELECT COUNT(*) AS count FROM reviews WHERE user_id = ?").get(userId) as { count: number };
  const likesReceived = await db().prepare(`SELECT COUNT(*) AS count FROM feed_likes
    JOIN feed_posts ON feed_posts.id = feed_likes.post_id
    WHERE feed_posts.user_id = ? AND feed_likes.user_id != ?`).get(userId, userId) as { count: number };
  return { replies: Number(replies?.count ?? 0), reviews: Number(reviews?.count ?? 0), likesReceived: Number(likesReceived?.count ?? 0) };
}

export type ProfileMediaRow = {
  id: string;
  filename: string;
  mime: string;
  size: number;
  owner_type: "post" | "comment";
  owner_id: string;
  post_id: string;
  created_at: string;
};

export async function feedMediaByAuthor(authorId: string, limit = 60): Promise<ProfileMediaRow[]> {
  return await db().prepare(`SELECT media_attachments.id, media_attachments.filename, media_attachments.mime, media_attachments.size,
    media_attachments.owner_type, media_attachments.owner_id,
    CASE WHEN media_attachments.owner_type = 'post' THEN media_attachments.owner_id ELSE feed_comments.post_id END AS post_id,
    media_attachments.created_at
    FROM media_attachments
    LEFT JOIN feed_comments ON media_attachments.owner_type = 'comment' AND feed_comments.id = media_attachments.owner_id
    LEFT JOIN feed_posts AS post_owner ON media_attachments.owner_type = 'post' AND post_owner.id = media_attachments.owner_id
    LEFT JOIN feed_posts AS comment_post ON feed_comments.post_id = comment_post.id
    WHERE (media_attachments.owner_type = 'post' AND post_owner.user_id = ?)
       OR (media_attachments.owner_type = 'comment' AND feed_comments.user_id = ?)
    ORDER BY media_attachments.created_at DESC, media_attachments.rowid DESC
    LIMIT ?`).all(authorId, authorId, limit) as ProfileMediaRow[];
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
  return await db().prepare(`SELECT id, ticket_number, subject, body, status, created_at, user_id AS requester_id
    FROM support_tickets WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 50`).all(userId) as SupportTicketRow[];
}

export async function allSupportTickets(): Promise<SupportTicketRow[]> {
  return await db().prepare(`SELECT support_tickets.id, support_tickets.ticket_number, subject, body, status, support_tickets.created_at,
    support_tickets.user_id AS requester_id,
    COALESCE(NULLIF(trim(COALESCE(users.first_name, '') || ' ' || COALESCE(users.last_name, '')), ''), users.name) AS requester
    FROM support_tickets JOIN users ON users.id = support_tickets.user_id
    ORDER BY support_tickets.created_at DESC, support_tickets.rowid DESC LIMIT 100`).all() as SupportTicketRow[];
}

const notificationPostPreview = `(SELECT id FROM media_attachments WHERE owner_type = 'post' AND owner_id = feed_posts.id AND mime LIKE 'image/%' ORDER BY position LIMIT 1)`;
const notificationCommentPreview = `COALESCE(
  (SELECT id FROM media_attachments WHERE owner_type = 'comment' AND owner_id = feed_comments.id AND mime LIKE 'image/%' ORDER BY position LIMIT 1),
  ${notificationPostPreview}
)`;

const notificationActorAvatar = `CASE WHEN actor.avatar_data IS NOT NULL THEN actor.id END`;

export async function personalNotificationsFor(userId: string): Promise<PersonalNotification[]> {
  return await db().prepare(`
    SELECT feed_likes.post_id || ':' || feed_likes.user_id || ':like' AS id, 'like' AS kind,
      COALESCE(actor.username, actor.name) AS actor, substr(feed_posts.body, 1, 110) AS detail,
      feed_posts.id AS post_id, NULL AS comment_id, ${notificationPostPreview} AS preview_media_id,
      actor.id AS actor_id, ${notificationActorAvatar} AS actor_avatar_id,
      feed_likes.created_at AS created_at
    FROM feed_likes JOIN feed_posts ON feed_posts.id = feed_likes.post_id
      JOIN users AS actor ON actor.id = feed_likes.user_id
    WHERE feed_posts.user_id = ? AND feed_likes.user_id != ? AND feed_likes.created_at IS NOT NULL
    UNION ALL
    SELECT feed_mentions.post_id || ':' || feed_mentions.user_id || ':mention', 'mention',
      COALESCE(actor.username, actor.name), substr(feed_posts.body, 1, 110), feed_posts.id, NULL,
      ${notificationPostPreview}, actor.id, ${notificationActorAvatar}, feed_mentions.created_at
    FROM feed_mentions JOIN feed_posts ON feed_posts.id = feed_mentions.post_id
      JOIN users AS actor ON actor.id = feed_posts.user_id
    WHERE feed_mentions.user_id = ?
    UNION ALL
    SELECT feed_comments.id, CASE WHEN parent.user_id = ? THEN 'reply' ELSE 'comment' END AS kind,
      COALESCE(actor.username, actor.name) AS actor,
      substr(feed_comments.body, 1, 110) AS detail, feed_posts.id AS post_id,
      feed_comments.id AS comment_id, ${notificationCommentPreview},
      actor.id, ${notificationActorAvatar}, feed_comments.created_at
    FROM feed_comments JOIN feed_posts ON feed_posts.id = feed_comments.post_id
      JOIN users AS actor ON actor.id = feed_comments.user_id
      LEFT JOIN feed_comments AS parent ON parent.id = feed_comments.parent_id
    WHERE feed_comments.user_id != ? AND (feed_posts.user_id = ? OR EXISTS (
      SELECT 1 FROM feed_likes AS mine WHERE mine.post_id = feed_posts.id AND mine.user_id = ?) OR EXISTS (
      SELECT 1 FROM feed_comments AS parent WHERE parent.id = feed_comments.parent_id AND parent.user_id = ?))
    UNION ALL
    SELECT friendships.id || ':friend_request', 'friend_request',
      COALESCE(actor.username, actor.name), 'te envió una solicitud de amistad',
      friendships.id, NULL, NULL, actor.id, ${notificationActorAvatar}, friendships.created_at
    FROM friendships JOIN users AS actor ON actor.id = friendships.requester_id
    WHERE friendships.addressee_id = ? AND friendships.status = 'pending'
    ORDER BY created_at DESC LIMIT 40
  `).all(userId, userId, userId, userId, userId, userId, userId, userId, userId) as PersonalNotification[];
}
