"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MirageNav } from "./landing";
import "./account-system-blog.css";

const phases = [
  {
    id: "correo",
    number: "01",
    short: "Correo",
    title: "Empiezas con tu correo @uabc.edu.mx",
    body: "Solo pedimos tu correo institucional para comprobar que perteneces a la universidad. No es un login de UABC: es un filtro de comunidad.",
  },
  {
    id: "codigo",
    number: "02",
    short: "Código",
    title: "Te mandamos un código de verificación",
    body: "Ese código llega a tu bandeja. Lo escribes en UABC.app y listo. En ningún paso te pedimos la contraseña de UABC, del portal escolar ni de tu correo.",
  },
  {
    id: "password",
    number: "03",
    short: "Contraseña",
    title: "Creas una contraseña solo para UABC.app",
    body: "La contraseña que eliges es de esta plataforma, no la de la universidad. Se guarda cifrada en nuestro sistema. Tus credenciales de UABC no pasan por nosotros.",
  },
  {
    id: "sesion",
    number: "04",
    short: "Sesión",
    title: "Entras con tu cuenta de UABC.app",
    body: "Al iniciar sesión usas el correo verificado y la contraseña que tú creaste aquí. La sesión se mantiene con una cookie propia del sitio para que no tengas que entrar a cada rato.",
  },
] as const;

const toc = [
  { id: "resumen", label: "Qué está pasando" },
  ...phases.map((phase) => ({ id: phase.id, label: phase.title })),
];

function PhaseVisual({ id, active }: { id: (typeof phases)[number]["id"]; active: boolean }) {
  if (id === "correo") {
    return <div className="ab-flow" data-active={active || undefined}>
      <span className="ab-chip">tú@uabc.edu.mx</span>
      <span className="ab-arrow" aria-hidden="true">→</span>
      <span className="ab-chip" data-tone="accent">¿Eres de UABC?</span>
      <span className="ab-arrow" aria-hidden="true">→</span>
      <span className="ab-chip">Sigue</span>
    </div>;
  }
  if (id === "codigo") {
    return <div className="ab-lock">
      <div className="ab-code-grid" aria-hidden="true">
        {"482917".split("").map((digit, index) => <span key={`${digit}-${index}`}>{digit}</span>)}
      </div>
      <strong>Código al correo</strong>
      <small>No pedimos la contraseña de UABC. Solo confirmamos que el buzón es tuyo.</small>
    </div>;
  }
  if (id === "password") {
    return <div className="ab-flow">
      <span className="ab-chip" data-tone="danger">Contraseña UABC</span>
      <span className="ab-arrow" aria-hidden="true">≠</span>
      <span className="ab-chip" data-tone="accent">Contraseña UABC.app</span>
    </div>;
  }
  return <div className="ab-session" aria-hidden="true">
    <div className="ab-session-row"><span>Correo verificado</span><b>sí</b></div>
    <div className="ab-session-row"><span>Contraseña de la app</span><b>hash local</b></div>
    <div className="ab-session-row"><span>Cookie de sesión</span><b>propia</b></div>
  </div>;
}

export function AccountSystemBlog() {
  const [activeId, setActiveId] = useState<string>("resumen");
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    const nodes = Object.values(sectionRefs.current).filter(Boolean) as HTMLElement[];
    if (!nodes.length) return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible?.target.id) setActiveId(visible.target.id);
    }, { rootMargin: "-28% 0px -48% 0px", threshold: [0.15, 0.35, 0.55] });
    for (const node of nodes) observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const activePhaseIndex = Math.max(0, phases.findIndex((phase) => phase.id === activeId));

  return (
    <main className="phantom-page phantom-information-page account-blog">
      <MirageNav />
      <div className="account-blog-shell">
        <header className="account-blog-hero">
          <p className="account-blog-kicker">Seguridad · Cuentas</p>
          <h1>Cómo funciona el sistema de cuentas de UABC.app</h1>
          <p className="account-blog-lede">
            Circula la idea de que al registrarte “compartes” tu contraseña de la universidad.
            No. Aquí explicamos, paso por paso, qué pedimos, para qué y qué nunca pedimos.
          </p>
          <div className="account-blog-meta">
            <span><strong>Publicado</strong> 21 dic 2026</span>
            <span><strong>Categoría</strong> Seguridad</span>
            <span><strong>Lectura</strong> ~3 min</span>
          </div>
          <a className="account-blog-jump" href="#fases">Ver el flujo por fases</a>
        </header>

        <div className="account-blog-layout">
          <nav className="account-blog-toc" aria-label="Contenido">
            {toc.map((item, index) => (
              <a key={item.id} href={`#${item.id}`} data-active={activeId === item.id || undefined}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                {item.label}
              </a>
            ))}
          </nav>

          <div className="account-blog-main">
            <section
              id="resumen"
              className="account-blog-summary"
              ref={(node) => { sectionRefs.current.resumen = node; }}
            >
              <h2>Qué está pasando</h2>
              <p>
                UABC.app no es un servicio oficial de la universidad y no se vende como tal.
                Nadie tiene que “avalar” una herramienta estudiantil para que exista.
              </p>
              <p>
                Para entrar, usamos el correo institucional solo como prueba de que eres de UABC:
                te mandamos un código de verificación. Tus credenciales del portal escolar no pasan por nosotros.
              </p>
              <ul>
                <li>No pedimos la contraseña de UABC en ningún momento.</li>
                <li>El correo @uabc.edu.mx sirve para verificar comunidad, no para “entrar como UABC”.</li>
                <li>La contraseña que creas después es exclusiva de UABC.app.</li>
              </ul>
              <p>
                Si no quieres usarla, no la uses. Pero no alarmes a la gente diciendo que “compartes contraseña”
                cuando eso simplemente no ocurre.
              </p>
            </section>

            <div id="fases" className="account-blog-phases-rail">
              <div className="account-blog-phases-track" role="tablist" aria-label="Fases del registro">
                {phases.map((phase, index) => (
                  <button
                    key={phase.id}
                    type="button"
                    className="account-blog-phase-dot"
                    role="tab"
                    aria-selected={activeId === phase.id}
                    data-active={activeId === phase.id || undefined}
                    data-done={index < activePhaseIndex || undefined}
                    onClick={() => document.getElementById(phase.id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                  >
                    <i>{index + 1}</i>
                    <small>{phase.short}</small>
                  </button>
                ))}
              </div>
            </div>

            {phases.map((phase) => (
              <section
                key={phase.id}
                id={phase.id}
                className="account-blog-phase"
                data-active={activeId === phase.id || undefined}
                ref={(node) => { sectionRefs.current[phase.id] = node; }}
              >
                <div className="account-blog-phase-copy">
                  <h2>{phase.title}</h2>
                  <p>{phase.body}</p>
                </div>
                <div className="account-blog-visual">
                  <PhaseVisual id={phase.id} active={activeId === phase.id} />
                </div>
              </section>
            ))}
          </div>

          <aside className="account-blog-aside">
            <div>
              <strong>Publicado</strong>
              21 de diciembre de 2026
            </div>
            <div>
              <strong>Categoría</strong>
              Seguridad
            </div>
            <div>
              <strong>Temas</strong>
              Cuentas, verificación, privacidad
            </div>
            <div>
              <strong>También</strong>
              <Link href="/privacy">Privacidad</Link>
              {" · "}
              <Link href="/blog">Blog</Link>
            </div>
          </aside>
        </div>
      </div>
      <footer className="phantom-information-footer">
        <Link href="/">Inicio</Link>
        <Link href="/blog">Blog</Link>
        <Link href="/status">Estado</Link>
        <Link href="/terms">Términos</Link>
        <Link href="/privacy">Privacidad</Link>
        <a href="https://discord.gg/uabc" rel="noopener noreferrer" target="_blank">Soporte ↗</a>
      </footer>
    </main>
  );
}
