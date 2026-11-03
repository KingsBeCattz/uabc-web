import { redirect } from "next/navigation";
import { currentAccount } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const account = await currentAccount();
  if (!account) redirect("/login?next=/dashboard");
  if (!account.name) redirect("/bienvenida");
  return children;
}
