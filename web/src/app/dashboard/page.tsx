import { DashboardNavigation } from "@/components/dashboard-navigation";
import { currentAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
  const account = await currentAccount();
  if (!account) redirect("/login?next=/dashboard");
  const profile = db().prepare("SELECT username, avatar_data IS NOT NULL AS has_avatar FROM users WHERE id = ?")
    .get(account.id) as { username: string | null; has_avatar: number } | undefined;
  const username = profile?.username || account.name || account.email.split("@")[0];
  const posts = db().prepare(`SELECT feed_posts.id, feed_posts.body, feed_posts.created_at,
    COALESCE(users.username, users.name) AS author
    FROM feed_posts JOIN users ON users.id = feed_posts.user_id
    ORDER BY feed_posts.created_at DESC, feed_posts.rowid DESC LIMIT 30`)
    .all() as { id: string; body: string; created_at: string; author: string }[];
  return <main className="dashboard-page"><DashboardNavigation username={username} hasAvatar={Boolean(profile?.has_avatar)} initialPosts={posts} /></main>;
}
