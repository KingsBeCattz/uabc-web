import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { renderDashboardRoute } from "@/lib/dashboard-page";

export default async function ProfilePage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  if (!/^[a-z0-9_.-]{1,32}$/i.test(handle)) notFound();
  const user = await db().prepare("SELECT id FROM users WHERE lower(username) = lower(?)").get(handle) as { id: string } | undefined;
  if (!user) notFound();
  return renderDashboardRoute({ kind: "user", id: user.id });
}
