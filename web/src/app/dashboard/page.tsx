import { DashboardNavigation } from "@/components/dashboard-navigation";
import { currentAccount } from "@/lib/auth";
import { allReviews, db, feedPostsFor, marketplaceItems, personalNotificationsFor, plansForUser } from "@/lib/db";
import { professors } from "@/lib/professors";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
  const account = await currentAccount();
  if (!account) redirect("/login?next=/dashboard");
  const profile = db().prepare("SELECT username, first_name, last_name, campus, faculty, career, bio, role, show_campus, show_faculty, show_career, allow_post_likes, allow_post_comments, avatar_data IS NOT NULL AS has_avatar FROM users WHERE id = ?")
    .get(account.id) as { username: string | null; first_name: string | null; last_name: string | null; campus: string | null; faculty: string | null; career: string | null; bio: string | null; role: string; show_campus: number; show_faculty: number; show_career: number; allow_post_likes: number; allow_post_comments: number; has_avatar: number } | undefined;
  const username = profile?.username || account.name || account.email.split("@")[0];
  const posts = feedPostsFor(account.id);
  const items = marketplaceItems();
  const plans = plansForUser(account.id);
  return <main className="dashboard-page"><DashboardNavigation username={username} hasAvatar={Boolean(profile?.has_avatar)} initialPosts={posts} initialItems={items} initialReviews={allReviews()} initialPlans={plans} notifications={personalNotificationsFor(account.id)} professors={professors} account={{ id: account.id, email: account.email, name: account.name, firstName: profile?.first_name ?? "", lastName: profile?.last_name ?? "", campus: profile?.campus ?? null, faculty: profile?.faculty ?? null, career: profile?.career ?? null, bio: profile?.bio ?? null, savedPlans: plans.length, role: profile?.role ?? "user", showCampus: Boolean(profile?.show_campus ?? 1), showFaculty: Boolean(profile?.show_faculty ?? 1), showCareer: Boolean(profile?.show_career ?? 1), allowPostLikes: Boolean(profile?.allow_post_likes ?? 1), allowPostComments: Boolean(profile?.allow_post_comments ?? 1) }} /></main>;
}
