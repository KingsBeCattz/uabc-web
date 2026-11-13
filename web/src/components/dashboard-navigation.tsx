"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Bell, CalendarDays, ChevronDown, House, LogOut, Settings2, Store, UserRound, Utensils } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CommunityFeed, type FeedPost } from "@/components/community-feed";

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
  { id: "perfil", label: "Perfil", icon: UserRound },
  { id: "notificaciones", label: "Notificaciones", icon: Bell },
  { id: "horarios", label: "Horarios", icon: CalendarDays },
  { id: "ajustes", label: "Ajustes", icon: Settings2 },
] as const;

const sectionLayouts: Record<Destination | SidebarSection, { title: string; panels: readonly [string, string, string, string] }> = {
  feed: { title: "Feed", panels: ["Publicaciones", "Comunidad", "Novedades", "Actividad"] },
  marketplace: { title: "Marketplace", panels: ["Explorar", "Categorías", "Publicaciones", "Guardados"] },
  profesores: { title: "Ranking de profesores", panels: ["Ranking", "Por campus", "Reseñas", "Buscar profesor"] },
  comida: { title: "Comida", panels: ["Lugares", "Cerca de ti", "Reseñas", "Favoritos"] },
  perfil: { title: "Perfil", panels: ["Portada", "Información", "Publicaciones", "Reseñas"] },
  notificaciones: { title: "Notificaciones", panels: ["Recientes", "Actividad", "Avisos", "Solicitudes"] },
  ajustes: { title: "Ajustes", panels: ["Cuenta", "Privacidad", "Notificaciones", "Preferencias"] },
};

type SectionChange = { source: "navbar" | "sidebar"; direction: -1 | 1 };

const sectionVariants = {
  enter: ({ source, direction }: SectionChange) => ({ opacity: 0, x: source === "navbar" ? direction * 52 : 0 }),
  center: { opacity: 1, x: 0 },
  exit: ({ source, direction }: SectionChange) => ({ opacity: 0, x: source === "navbar" ? direction * -52 : 0 }),
};

export function DashboardNavigation({ username, hasAvatar, initialPosts }: { username: string; hasAvatar: boolean; initialPosts: FeedPost[] }) {
  const [active, setActive] = useState<Destination | SidebarSection>("feed");
  const [sectionChange, setSectionChange] = useState<SectionChange>({ source: "sidebar", direction: 1 });
  const [open, setOpen] = useState(false);
  const [posts, setPosts] = useState(initialPosts);
  const menuRef = useRef<HTMLDivElement>(null);
  const lastNavIndex = useRef(0);
  const reducedMotion = useReducedMotion();
  const activeNavIndex = destinations.findIndex(({ id }) => id === active);
  const section = sectionLayouts[active];

  const selectNav = (id: Destination) => {
    if (id === active) return;
    const nextIndex = destinations.findIndex((destination) => destination.id === id);
    setSectionChange({ source: "navbar", direction: nextIndex >= lastNavIndex.current ? 1 : -1 });
    lastNavIndex.current = nextIndex;
    setActive(id);
  };

  const selectSidebar = (id: SidebarSection) => {
    setOpen(false);
    if (id === active) return;
    setSectionChange({ source: "sidebar", direction: 1 });
    setActive(id);
  };

  useEffect(() => {
    if (!open) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return <>
    <header className="dashboard-header">
      <div className="dashboard-account-menu" ref={menuRef} data-open={open}>
        <button type="button" className="dashboard-account-trigger" aria-expanded={open} aria-controls="dashboard-account-options" onClick={() => setOpen((value) => !value)} data-cuelume-open="">
          <span className="dashboard-account-avatar" aria-hidden="true" style={hasAvatar ? { backgroundImage: "url('/api/auth/avatar')" } : undefined}>
            {!hasAvatar && <UserRound size={18} strokeWidth={1.8} />}
          </span>
          <span className="dashboard-account-name">{username}</span>
          <ChevronDown className="dashboard-account-chevron" size={17} strokeWidth={1.8} aria-hidden="true" />
        </button>
        <div className="dashboard-account-expand" id="dashboard-account-options" inert={!open}>
          <nav className="dashboard-account-links" aria-label="Opciones de la cuenta">
            {sidebarSections.map(({ id, label, icon: Icon }) => id === "horarios" ?
              <Link key={id} href="/dashboard/horarios" className="dashboard-account-item" data-cuelume-navigate=""><Icon size={18} strokeWidth={1.8} aria-hidden="true" />{label}</Link> :
              <button key={id} type="button" className="dashboard-account-item" aria-pressed={active === id} onClick={() => selectSidebar(id)}>
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />{label}
              </button>,
            )}
            <form action="/api/auth/logout" method="post" className="dashboard-account-logout">
              <button type="submit" className="dashboard-account-item dashboard-account-item-danger" data-cuelume-close=""><LogOut size={18} strokeWidth={1.8} aria-hidden="true" />Cerrar sesión</button>
            </form>
          </nav>
        </div>
      </div>
      <nav className="dashboard-top-navigation" aria-label="Secciones principales">
        <span className="dashboard-nav-indicator" aria-hidden="true" style={{ transform: `translateX(${Math.max(activeNavIndex, 0) * 100}%)`, opacity: activeNavIndex < 0 ? 0 : 1 }} />
        {destinations.map(({ id, label, icon: Icon }) =>
          <button
            key={id}
            type="button"
            className="dashboard-nav-item"
            aria-label={label}
            aria-pressed={active === id}
            title={label}
            onClick={() => selectNav(id)}
          >
            <Icon size={26} strokeWidth={1.8} aria-hidden={true} />
          </button>,
        )}
      </nav>
    </header>
    <AnimatePresence mode="wait" custom={sectionChange}>
      <motion.section key={active} className="dashboard-content" aria-labelledby="dashboard-section-title"
        custom={sectionChange} variants={sectionVariants} initial="enter" animate="center" exit="exit"
        transition={{ duration: reducedMotion ? 0 : sectionChange.source === "navbar" ? 0.3 : 0.22, ease: [0.22, 1, 0.36, 1] }}>
        <h1 id="dashboard-section-title">{section.title}</h1>
        {active === "feed" ? <CommunityFeed username={username} hasAvatar={hasAvatar} posts={posts} onCreated={(post) => setPosts((current) => [post, ...current])} onUpdate={(id, changes) => setPosts((current) => current.map((post) => post.id === id ? { ...post, ...changes } : post))} onNavigate={selectNav} /> :
          <div className="dashboard-bento-grid" data-view={active}>
            {section.panels.map((panel, index) => <div key={panel} className="dashboard-bento" data-slot={index + 1}>
              <h2>{panel}</h2>
              {active === "marketplace" && index === 0 && <div className="dashboard-preview-list">
                <div className="dashboard-preview-card"><Image src="/assets/feed/books.jpg" alt="Libros apilados" width={88} height={72} /><p><strong>Libro de cálculo</strong><span>Publicado por Carlos N.</span></p></div>
                <p><strong>Apuntes de primer semestre</strong><span>Material de la comunidad</span></p>
              </div>}
              {active === "profesores" && index === 0 && <div className="dashboard-preview-list">
                <div className="dashboard-preview-card"><Image src="/assets/feed/professor.jpg" alt="Clase universitaria" width={88} height={72} /><p><strong>Busca y compara docentes</strong><span>Explora opiniones antes de armar tu horario.</span></p></div>
                <p><strong>Tijuana · Mexicali · Ensenada</strong><span>Ranking por campus</span></p>
              </div>}
              {active === "comida" && index === 0 && <div className="dashboard-preview-list">
                <div className="dashboard-preview-card"><Image src="/assets/feed/food.jpg" alt="Burrito servido con limón" width={88} height={72} /><p><strong>Lugares cerca del campus</strong><span>Descubre dónde comer entre clases.</span></p></div>
              </div>}
            </div>)}
          </div>}
      </motion.section>
    </AnimatePresence>
  </>;
}
