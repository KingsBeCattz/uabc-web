import { notFound, redirect } from "next/navigation";
import { parseDashboardPath, publicPostPath, publicProfilePath, publicProfessorPath } from "@/lib/dashboard-routes";
import { db } from "@/lib/db";
import { renderDashboardRoute } from "@/lib/dashboard-page";

export default async function DashboardViewPage({ params, searchParams }: { params: Promise<{ view: string[] }>; searchParams: Promise<{ comentario?: string }> }) {
  const { view } = await params;
  const route = parseDashboardPath(`/dashboard/${view.map(encodeURIComponent).join("/")}`);
  if (!route) notFound();
  if (route.kind === "post") {
    const post = await db().prepare("SELECT number FROM post_public_ids WHERE post_id = ?").get(route.id) as { number: number } | undefined;
    if (!post) notFound();
    const { comentario } = await searchParams;
    redirect(publicPostPath(post.number) + (comentario ? `?comentario=${encodeURIComponent(comentario)}` : ""));
  }
  if (route.kind === "user") {
    const user = await db().prepare("SELECT username FROM users WHERE id = ?").get(route.id) as { username: string | null } | undefined;
    if (!user) notFound();
    if (user.username) redirect(publicProfilePath(user.username));
  }
  if (route.kind === "professor") redirect(publicProfessorPath(route.id));
  return renderDashboardRoute(route);
}
