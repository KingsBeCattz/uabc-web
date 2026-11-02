import { redirect } from "next/navigation";
import { currentAccount } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  if (!await currentAccount()) redirect("/login?next=/dashboard");
  return children;
}
