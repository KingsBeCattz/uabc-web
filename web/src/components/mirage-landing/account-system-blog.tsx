"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MirageNav } from "./landing";
import "./account-system-blog.css";

const phases = [
  {
    id: "correo",
    label: "Correo",
    title: "El correo solo demuestra que la dirección es de la UABC",
    body: "Escribes lo que va antes de @uabc.edu.mx. Si el dominio no es ese, el registro se detiene. No abrimos el buzón y no pedimos la contraseña del correo. Comprobamos que la dirección pertenece a la universidad.",
  },
  {
    id: "codigo",
    label: "Código",
    title: "Un código comprueba que el buzón es tuyo",
    body: "Llega un código de seis dígitos. Tienes diez minutos y cinco intentos. En la base no está el código: está un hash. Si lo escribes bien, se borra.",
  },
  {
    id: "contrasena",
    label: "Contraseña",
    title: "La contraseña se crea en esta página",
    body: "Inventas una de al menos ocho caracteres y la confirmas. Es de UABC.app. La del portal, la del correo y la de cualquier sistema de la universidad no aparecen en ningún paso. Guardamos un hash scrypt con una sal distinta por cuenta. La contraseña que tecleaste no queda escrita.",
  },
  {
    id: "sesion",
    label: "Sesión",
    title: "La sesión es de este sitio",
    body: "Al entrar, el navegador guarda una cookie por catorce días. El JavaScript de la página no puede leerla. En producción viaja solo por HTTPS. En el servidor queda un hash de esa sesión, no tu contraseña y no una sesión del portal.",
  },
] as const;

function PhaseVisual({ id }: { id: (typeof phases)[number]["id"] }) {
  if (id === "correo") {
    return (
      <p className="ab-mail">
        tu.nombre
        <b>@uabc.edu.mx</b>
      </p>
    );
  }
  if (id === "codigo") {
    return (
      <div>
        <p className="ab-digits" aria-hidden="true">
          {["4", "8", "2", "9", "1", "7"].map((digit) => <span key={digit}>{digit}</span>)}
        </p>
        <p className="ab-visual-note">Ejemplo. El código real llega a tu correo.</p>
      </div>
    );
  }
  if (id === "contrasena") {
    return (
      <div className="ab-contrast">
        <p><span>Contraseña de UABC</span><strong>No se pide</strong></p>
        <p><span>Contraseña de UABC.app</span><strong>La creas aquí</strong></p>
      </div>
    );
  }
  return (
    <div className="ab-contrast">
      <p><span>Cookie del sitio</span><strong>14 días</strong></p>
      <p><span>En el servidor</span><strong>Hash de la sesión</strong></p>
      <p><span>Portal de UABC</span><strong>No participa</strong></p>
    </div>
  );
}

export function AccountSystemBlog() {
  const pinRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [showShot, setShowShot] = useState(true);

  useEffect(() => {
    const pin = pinRef.current;
    const stage = stageRef.current;
    if (!pin || !stage) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const total = pin.offsetHeight - window.innerHeight;
      const scrolled = Math.min(Math.max(-pin.getBoundingClientRect().top, 0), Math.max(total, 0));
      const progress = total > 0 ? scrolled / total : 0;
      stage.style.setProperty("--ab-p", progress.toFixed(4));
      const index = Math.round(progress * (phases.length - 1));
      setActive((current) => (current === index ? current : index));
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  function goToPhase(index: number) {
    const pin = pinRef.current;
    if (!pin) return;
    const total = pin.offsetHeight - window.innerHeight;
    const top = window.scrollY + pin.getBoundingClientRect().top + (total * index) / (phases.length - 1);
    window.scrollTo({ top, behavior: "smooth" });
  }

  return (
    <main className="phantom-page phantom-information-page account-blog">
      <MirageNav />
      <article className="ab-essay">
        <header>
          <p className="ab-meta"><time dateTime="2026-12-21">21 dic 2026</time><span>Cuentas</span></p>
          <h1>Nos acusan de pedir credenciales de UABC</h1>
          <p className="ab-lede">
            Un comentario advirtió que en esta app se comparten el correo y la contraseña, y preguntó si la universidad la avala. Esto es lo que pedimos, lo que no pedimos y cómo queda guardado.
          </p>
        </header>

        {showShot && (
          <figure className="ab-comment">
            <img
              src="/blog/comentario-cuentas.png"
              alt="Comentario con el nombre oculto. Pregunta si UABC avala la app y advierte sobre compartir correo y contraseña en un servidor sin certificación."
              onError={() => setShowShot(false)}
            />
            <figcaption>Comentario en la publicación de la coordinación, diciembre de 2026. El nombre está oculto.</figcaption>
          </figure>
        )}

        <div className="ab-prose">
          <p>
            El comentario está debajo de una publicación de la Coordinación General de Servicios Estudiantiles y Gestión Escolar. Hace dos preguntas. Si esa coordinación avala UABC.app. Y si conviene darle a esta app el correo y la contraseña, en un servidor que no tiene una certificación de la universidad.
          </p>
          <p>
            La acusación de fondo es concreta: que al registrarte te pedimos credenciales oficiales. El correo institucional y la contraseña con la que entras a los sistemas de UABC. No es un malentendido pequeño. Si fuera cierto, esta app estaría pidiendo la llave de la cuenta universitaria.
          </p>
          <p>
            No la avala. UABC.app no es un sistema de la universidad, no inicia sesión en el portal escolar y no tiene un certificado de la coordinación que podamos enseñar. Si alguien busca ese sello, no está en esta página. Ponerlo sería peor que la acusación.
          </p>
          <p>
            Sobre los datos, la respuesta tiene que separar dos cosas que el comentario junta. Sí pedimos un correo. Y sí pedimos una contraseña. No son las del portal.
          </p>
          <p>
            El correo tiene que terminar en @uabc.edu.mx. La app es para quien estudia o trabaja en la universidad, y esa dirección es la forma de comprobar que existe ahí. No abrimos el buzón. No leemos los mensajes. No pedimos la contraseña del correo. Mandamos un código de seis dígitos y, si lo escribes, damos por hecho que el buzón es tuyo.
          </p>
          <p>
            La contraseña es otra. No es la del portal, ni la del correo, ni la de ningún sistema de la universidad. En el registro no hay un paso que diga “entra con tu usuario de UABC”. Hay un paso para inventar una contraseña de al menos ocho caracteres, y otro para repetirla. Esa contraseña nace en UABC.app y solo sirve para entrar a UABC.app.
          </p>
          <p>
            Pedir la contraseña del portal sería pedirte acceso a tu kardex, a tu inscripción y a tu correo institucional. Eso no ocurre. Lo que se guarda es una contraseña nueva, elegida aquí, que no abre nada de la universidad.
          </p>
          <p>
            El nombre y el correo se guardan porque hacen falta para reconocerte y para escribirte. La contraseña no se guarda como la escribiste. Se guarda un hash scrypt, con una sal distinta para cada cuenta. Quien lea la base ve ese hash, no la contraseña. El código de verificación tampoco se guarda en claro: dura diez minutos, aguanta cinco intentos, se almacena como hash y se borra cuando lo usas bien.
          </p>
          <p>
            La sesión va aparte. Al entrar, el navegador guarda una cookie que el JavaScript de la página no puede leer. Dura catorce días. En producción viaja solo por HTTPS. En el servidor no guardamos la cookie tal cual: guardamos un hash. Cerrar sesión borra ese registro. Esa cookie no abre el portal. No tenemos con qué abrirlo.
          </p>
          <p>
            Lo de la certificación se queda como está. Este servidor no está certificado por UABC, y no vamos a poner un sello que no existe. Lo que sí podemos decir, sin rodeos, es qué dato entra, para qué entra y qué nunca entra.
          </p>
          <p>
            El resto es el registro, fase por fase. Si sigues bajando, la página deja de bajar: cada fase entra por la derecha.
          </p>
          <p>
            El detalle de los datos está en <Link href="/privacy">Privacidad</Link>.
          </p>
        </div>
      </article>

      <div className="ab-pin" ref={pinRef} style={{ ["--ab-count" as string]: phases.length }}>
        <div className="ab-stage" ref={stageRef}>
          <div className="ab-track">
            {phases.map((phase, index) => (
              <section className="ab-phase" id={phase.id} key={phase.id} aria-labelledby={`${phase.id}-title`}>
                <div className="ab-phase-inner">
                  <div className="ab-phase-copy">
                    <p className="ab-phase-index">{String(index + 1).padStart(2, "0")}</p>
                    <h2 id={`${phase.id}-title`}>{phase.title}</h2>
                    <p>{phase.body}</p>
                  </div>
                  <div className="ab-phase-visual">
                    <PhaseVisual id={phase.id} />
                  </div>
                </div>
              </section>
            ))}
          </div>
          <div className="ab-rail">
            <div className="ab-rail-bar" aria-hidden="true"><span /></div>
            <div className="ab-rail-labels" role="tablist" aria-label="Fases del registro">
              {phases.map((phase, index) => (
                <button
                  key={phase.id}
                  type="button"
                  role="tab"
                  aria-selected={active === index}
                  data-active={active === index || undefined}
                  onClick={() => goToPhase(index)}
                >
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  {phase.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <p className="ab-closer">
        Eso es todo lo que pide el registro. Si la acusación era que nos llevamos la contraseña de la universidad, esa contraseña no entra en ningún paso.
      </p>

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
