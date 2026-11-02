import Link from "next/link";
import { ArrowRight, CalendarDays, GraduationCap } from "lucide-react";
import { Button, Typography } from "@heroui/react";
import { currentAccount } from "@/lib/auth";
import { allReviews } from "@/lib/db";
import { professors } from "@/lib/professors";
import { ProfessorExplorer } from "@/components/professor-explorer";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const account = await currentAccount();
  const reviews = allReviews();
  return <main className="landing-page">
    <header className="site-header">
      <Link href="/" className="site-brand" aria-label="Ruta, inicio"><span className="brand-mark">r</span><span>ruta<span className="brand-dot">.</span></span></Link>
      <nav aria-label="Navegación principal" className="site-nav">
        <a href="#profesores">Profesores</a>
        <a href="#horarios">Horarios</a>
        <Link href={account ? "/dashboard" : "/login?next=/dashboard"} className="nav-entry">{account ? "Mi espacio" : "Entrar"}<ArrowRight size={15} aria-hidden="true" /></Link>
      </nav>
    </header>

    <section className="landing-hero" id="profesores">
      <div className="landing-hero-top"><div className="landing-hero-copy">
        <Typography type="body-sm" color="muted">UABC · Oferta 2024-2</Typography>
        <Typography type="h1">Conoce a quien podría darte clase</Typography>
        <Typography type="body-sm" color="muted">Busca profesores por nombre o materia. Consulta sus grupos y las reseñas que otros alumnos hayan compartido.</Typography>
        <div className="landing-hero-actions">
          <a className="primary-link" href="#directorio">Explorar profesores <ArrowRight size={17} aria-hidden="true" /></a>
          <a className="text-link" href="#horarios">Ir a horarios <ArrowRight size={16} aria-hidden="true" /></a>
        </div>
      </div><div className="landing-hero-aside" aria-hidden="true">
        <div className="hero-index-line"><span>01</span><span>Busca a tu profesor</span></div>
        <div className="hero-index-line"><span>02</span><span>Revisa su oferta</span></div>
        <div className="hero-index-line"><span>03</span><span>Lee opiniones</span></div>
      </div></div>
      <div className="landing-directory" id="directorio" aria-labelledby="directory-heading">
      <div className="directory-heading"><div><Typography type="body-xs" color="muted">Directorio</Typography><Typography type="h2" id="directory-heading">Profesores y reseñas</Typography></div><span>{professors.length} profesores en la oferta histórica</span></div>
      <ProfessorExplorer professors={professors} reviews={reviews} signedIn={Boolean(account)} />
      </div>
    </section>

    <section className="schedule-callout" id="horarios">
      <div className="schedule-callout-icon"><CalendarDays size={24} strokeWidth={1.6} aria-hidden="true" /></div>
      <div><Typography type="body-xs" color="muted">Después de elegir tus materias</Typography><Typography type="h2">Arma una semana que sí te funcione</Typography><Typography type="body-sm" color="muted">Elige hasta siete materias, define tus horas y compara horarios sin choques con OR-Tools.</Typography></div>
      <Link href={account ? "/dashboard/horarios" : "/login?next=/dashboard/horarios"} className="primary-link">{account ? "Armar horario" : "Crear cuenta para empezar"}<ArrowRight size={17} aria-hidden="true" /></Link>
    </section>

    <footer className="site-footer"><span className="site-brand small"><span className="brand-mark">r</span><span>ruta<span className="brand-dot">.</span></span></span><span><GraduationCap size={15} aria-hidden="true" /> Proyecto independiente · Oferta histórica 2024-2</span><Link href="/metodologia">Cómo funciona</Link></footer>
  </main>;
}
