import { redirect } from "next/navigation";
import { dashboardSectionPath, type DashboardSection } from "@/lib/dashboard-routes";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ section?: string; discord?: string }> }) {
  const { section, discord } = await searchParams;
  const selected = section === "horarios" || section === "ajustes" || section === "perfil" ? section as DashboardSection : "feed";
  const query = discord ? `?discord=${encodeURIComponent(discord)}` : "";
  redirect(dashboardSectionPath(selected) + query);
}
