"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@heroui/react";
import { LayoutDashboard, LogOut, MapPinned } from "lucide-react";
import { AdminLogin } from "@/components/admin/admin-login";

export function AdminShell({ basePath, signedIn, children }: { basePath: string; signedIn: boolean; children: React.ReactNode }) {
  const pathname = usePathname();
  const [ready, setReady] = useState(signedIn);
  const markReady = useCallback(() => setReady(true), []);

  async function logout() {
    await fetch("/api/admin/session", { method: "DELETE" });
    setReady(false);
  }

  if (!ready) return <AdminLogin onReady={markReady} />;

  const home = basePath || "/";
  const mapHref = `${basePath}/restaurantes`;
  const onMap = pathname.endsWith("/restaurantes");

  return <div className="admin-app">
    <div className="admin-shell">
      <aside className="admin-side">
        <div className="admin-side-brand">
          <img src="/uabc-icon-green.svg" alt="UABC.app" />
          <span>admin.uabc.app</span>
        </div>
        <nav>
          <Link href={home} data-active={!onMap || undefined}><LayoutDashboard size={16} strokeWidth={1.8} /> Actividad</Link>
          <Link href={mapHref} data-active={onMap || undefined}><MapPinned size={16} strokeWidth={1.8} /> Restaurantes</Link>
        </nav>
        <div className="admin-side-spacer" />
        <Button className="admin-side-link" variant="ghost" onPress={() => void logout()}><LogOut size={16} strokeWidth={1.8} /> Salir</Button>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  </div>;
}
