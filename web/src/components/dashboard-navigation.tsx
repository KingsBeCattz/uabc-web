"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, CalendarDays, House, LogOut, Settings2, Store, UserRound, Utensils } from "lucide-react";

function RankingPodium({ size = 24, strokeWidth = 2 }: { size?: number; strokeWidth?: number; "aria-hidden"?: boolean }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 21v-8h7v8M9 21V7h6v14m0 0v-6h7v6M2 21h20" />
  </svg>;
}

const destinations = [
  { id: "feed", label: "Feed", icon: House },
  { id: "marketplace", label: "Marketplace", icon: Store },
  { id: "profesores", label: "Ranking de profesores", icon: RankingPodium },
  { id: "comida", label: "Comida", icon: Utensils },
] as const;

type Destination = (typeof destinations)[number]["id"];
type SidebarSection = "notificaciones" | "ajustes" | "perfil";

const sidebarSections = [
  { id: "notificaciones", label: "Notificaciones", icon: Bell },
  { id: "ajustes", label: "Ajustes", icon: Settings2 },
  { id: "perfil", label: "Perfil", icon: UserRound },
] as const;

export function DashboardNavigation() {
  const [active, setActive] = useState<Destination | SidebarSection>("feed");

  return <>
    <nav className="dashboard-top-navigation" aria-label="Secciones principales">
      {destinations.map(({ id, label, icon: Icon }) =>
        <button
          key={id}
          type="button"
          className="dashboard-nav-item"
          aria-label={label}
          aria-pressed={active === id}
          title={label}
          onClick={() => setActive(id)}
        >
          <Icon size={26} strokeWidth={1.8} aria-hidden={true} />
        </button>,
      )}
    </nav>
    <div className="dashboard-body">
      <aside className="dashboard-sidebar-outline" aria-label="Mi espacio">
        <nav className="dashboard-sidebar-links" aria-label="Opciones de la cuenta">
          <Link href="/dashboard/horarios" className="dashboard-sidebar-item" aria-label="Horarios" title="Horarios" data-cuelume-navigate=""><CalendarDays size={19} strokeWidth={1.8} aria-hidden="true" /><span>Horarios</span></Link>
          {sidebarSections.map(({ id, label, icon: Icon }) =>
            <button key={id} type="button" className="dashboard-sidebar-item" aria-label={label} aria-pressed={active === id} title={label} onClick={() => setActive(id)}>
              <Icon size={19} strokeWidth={1.8} aria-hidden="true" /><span>{label}</span>
            </button>,
          )}
        </nav>
        <form action="/api/auth/logout" method="post" className="dashboard-logout-form">
          <button type="submit" className="dashboard-sidebar-item" aria-label="Cerrar sesión" title="Cerrar sesión" data-cuelume-close=""><LogOut size={19} strokeWidth={1.8} aria-hidden="true" /><span>Cerrar sesión</span></button>
        </form>
      </aside>
    </div>
  </>;
}
