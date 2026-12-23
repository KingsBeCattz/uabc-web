import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { renderDashboardRoute } from "@/lib/dashboard-page";

export default async function PostPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  if (!/^[1-9]\d{0,14}$/.test(number)) notFound();
  const post = await db().prepare("SELECT post_id FROM post_public_ids WHERE number = ?").get(Number(number)) as { post_id: string } | undefined;
  if (!post) notFound();
  return renderDashboardRoute({ kind: "post", id: post.post_id });
}
