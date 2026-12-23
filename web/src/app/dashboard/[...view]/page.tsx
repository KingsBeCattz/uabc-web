import { notFound } from "next/navigation";
import { parseDashboardPath } from "@/lib/dashboard-routes";
import { renderDashboardRoute } from "@/lib/dashboard-page";

export default async function DashboardViewPage({ params }: { params: Promise<{ view: string[] }> }) {
  const { view } = await params;
  const route = parseDashboardPath(`/dashboard/${view.map(encodeURIComponent).join("/")}`);
  if (!route) notFound();
  return renderDashboardRoute(route);
}
