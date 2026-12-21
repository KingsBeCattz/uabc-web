import { DashboardNavigation } from "@/components/dashboard-navigation";
import recentChanges from "@/generated/recent-changes.json";
import { currentAccount } from "@/lib/auth";
import { allReviews, db, feedPostsFor, marketplaceItems, personalNotificationsFor, plansForUser } from "@/lib/db";
import { rankingProfessors, rankingSubjects } from "@/lib/professors";
import { levelForUser } from "@/lib/levels-store";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
  const account = await currentAccount();
  if (!account) redirect("/login?next=/dashboard");
  const profile = await db().prepare("SELECT username, first_name, last_name, campus, faculty, career, favorite_color, bio, birth_date, website, username_changed_at, role, show_campus, show_faculty, show_career, allow_post_likes, allow_post_comments, avatar_data IS NOT NULL AS has_avatar, banner_data IS NOT NULL AS has_banner FROM users WHERE id = ?")
    .get(account.id) as { username: string | null; first_name: string | null; last_name: string | null; campus: string | null; faculty: string | null; career: string | null; favorite_color: string | null; bio: string | null; birth_date: string | null; website: string | null; username_changed_at: string | null; role: string; show_campus: number; show_faculty: number; show_career: number; allow_post_likes: number; allow_post_comments: number; has_avatar: number; has_banner: number } | undefined;
  const username = profile?.username || account.name || account.email.split("@")[0];
  const posts = await feedPostsFor(account.id);
  const items = await marketplaceItems();
  const plans = await plansForUser(account.id);
  const level = await levelForUser(account.id);
  const discordLink = await db().prepare("SELECT discord_username FROM discord_links WHERE user_id = ?").get(account.id) as { discord_username: string } | undefined;
  return <main className="dashboard-page"><DashboardNavigation username={username} hasAvatar={Boolean(profile?.has_avatar)} initialLevel={level} initialPosts={posts} initialItems={items} initialReviews={await allReviews()} initialPlans={plans} notifications={await personalNotificationsFor(account.id)} professors={rankingProfessors} rankingSubjects={rankingSubjects} recentChanges={recentChanges} account={{ id: account.id, email: account.email, name: account.name, firstName: profile?.first_name ?? "", lastName: profile?.last_name ?? "", campus: profile?.campus ?? null, faculty: profile?.faculty ?? null, career: profile?.career ?? null, bio: profile?.bio ?? null, birthDate: profile?.birth_date ?? null, website: profile?.website ?? null, usernameChangedAt: profile?.username_changed_at ?? null, hasBanner: Boolean(profile?.has_banner), favoriteColor: profile?.favorite_color ?? null, savedPlans: plans.length, role: profile?.role ?? "user", discordUsername: discordLink?.discord_username ?? null, showCampus: Boolean(profile?.show_campus ?? 1), showFaculty: Boolean(profile?.show_faculty ?? 1), showCareer: Boolean(profile?.show_career ?? 1), allowPostLikes: Boolean(profile?.allow_post_likes ?? 1), allowPostComments: Boolean(profile?.allow_post_comments ?? 1), xp: level.xp }} /></main>;
}
