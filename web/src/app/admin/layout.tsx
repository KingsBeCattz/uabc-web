import type { Metadata } from "next";
import { adminBasePath, currentAdminSession } from "@/lib/admin-auth";
import { AdminShell } from "@/components/admin/admin-shell";
import "../admin.css";

export const metadata: Metadata = {
  title: "Admin · UABC.app",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const basePath = await adminBasePath();
  const signedIn = await currentAdminSession();
  return <AdminShell basePath={basePath} signedIn={signedIn}>{children}</AdminShell>;
}
