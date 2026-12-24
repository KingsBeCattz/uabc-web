import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { adminBasePath, currentAdminHost, currentAdminSession } from "@/lib/admin-auth";
import { AdminShell } from "@/components/admin/admin-shell";
import "../admin.css";

export const metadata: Metadata = {
  title: "Admin · UABC.app",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!await currentAdminHost()) notFound();
  const signedIn = await currentAdminSession();
  return <AdminShell basePath={adminBasePath()} signedIn={signedIn}>{children}</AdminShell>;
}
