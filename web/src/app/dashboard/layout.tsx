import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentAccount } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  icons: { icon: { url: "/uabc-icon-green.svg", type: "image/svg+xml" } },
};

export default async function DashboardLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const account = await currentAccount();
  if (!account) redirect("/login?next=/dashboard");
  if (!account.name) redirect("/bienvenida");
  return children;
}
