import { DashboardNavigation } from "@/components/dashboard-navigation";
import { currentAccount } from "@/lib/auth";
import { allReviews, db, feedPostsFor, marketplaceItems } from "@/lib/db";
import { professors } from "@/lib/professors";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
  const account = await currentAccount();
  if (!account) redirect("/login?next=/dashboard");
  const profile = db().prepare("SELECT username, campus, faculty, career, bio, role, avatar_data IS NOT NULL AS has_avatar FROM users WHERE id = ?")
    .get(account.id) as { username: string | null; campus: string | null; faculty: string | null; career: string | null; bio: string | null; role: string; has_avatar: number } | undefined;
  const username = profile?.username || account.name || account.email.split("@")[0];
  const posts = feedPostsFor(account.id);
  const items = marketplaceItems();
  const plans = db().prepare("SELECT COUNT(*) AS count FROM saved_plans WHERE user_id = ?").get(account.id) as { count: number };
  return <main className="dashboard-page"><DashboardNavigation username={username} hasAvatar={Boolean(profile?.has_avatar)} initialPosts={posts} initialItems={items} initialReviews={allReviews()} professors={professors} account={{ id: account.id, email: account.email, name: account.name, campus: profile?.campus ?? null, faculty: profile?.faculty ?? null, career: profile?.career ?? null, bio: profile?.bio ?? null, savedPlans: plans.count, role: profile?.role ?? "user" }} /></main>;
}
