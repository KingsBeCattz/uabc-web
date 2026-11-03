"use client";

import { useState } from "react";
import { House, Store, Utensils } from "lucide-react";

function RankingPodium({ size = 24, strokeWidth = 2 }: { size?: number; strokeWidth?: number; "aria-hidden"?: boolean }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 21v-8h7v8M9 21V7h6v14m0 0v-6h7v6M2 21h20" />
    <g fill="currentColor" stroke="none" fontFamily="inherit" fontSize="6" fontWeight="700" textAnchor="middle">
      <text x="5.5" y="19">2</text>
      <text x="12" y="14">1</text>
      <text x="18.5" y="20">3</text>
    </g>
  </svg>;
}

const destinations = [
  { id: "feed", label: "Feed", icon: House },
  { id: "marketplace", label: "Marketplace", icon: Store },
  { id: "profesores", label: "Ranking de profesores", icon: RankingPodium },
  { id: "comida", label: "Comida", icon: Utensils },
] as const;

type Destination = (typeof destinations)[number]["id"];

export function DashboardNavigation() {
  const [active, setActive] = useState<Destination>("feed");

  return <nav className="dashboard-top-navigation" aria-label="Secciones principales">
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
  </nav>;
}
