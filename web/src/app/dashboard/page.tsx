import { DashboardNavigation } from "@/components/dashboard-navigation";
import { currentAccount } from "@/lib/auth";
import { db, feedPostsFor } from "@/lib/db";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
  const account = await currentAccount();
  if (!account) redirect("/login?next=/dashboard");
  const profile = db().prepare("SELECT username, avatar_data IS NOT NULL AS has_avatar FROM users WHERE id = ?")
    .get(account.id) as { username: string | null; has_avatar: number } | undefined;
  const username = profile?.username || account.name || account.email.split("@")[0];
  const posts = feedPostsFor(account.id);
  return <main className="dashboard-page"><DashboardNavigation username={username} hasAvatar={Boolean(profile?.has_avatar)} initialPosts={posts} /></main>;
}
