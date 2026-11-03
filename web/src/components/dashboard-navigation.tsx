"use client";

import { useState } from "react";
import { House, Podium, Store, Utensils } from "lucide-react";

const destinations = [
  { id: "feed", label: "Feed", icon: House },
  { id: "marketplace", label: "Marketplace", icon: Store },
  { id: "profesores", label: "Ranking de profesores", icon: Podium },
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
        <Icon size={26} strokeWidth={1.8} aria-hidden="true" />
      </button>,
    )}
  </nav>;
}
