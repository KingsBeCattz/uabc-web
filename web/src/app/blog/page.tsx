import type { Metadata } from "next";
import Link from "next/link";
import { MarketingPage } from "@/components/mirage-landing/marketing-page";

export const metadata: Metadata = {
  title: "Blog · UABC.app",
  description: "Novedades y notas sobre UABC.app.",
};

export default function BlogPage() {
  return (
    <MarketingPage section="Blog" title="Lo que estamos construyendo" intro="Notas sobre el producto, la comunidad y cómo cuidamos las cuentas en UABC.app.">
      <article className="phantom-information-feature">
        <div className="phantom-information-feature-top"><span>Seguridad</span><span>01</span></div>
        <h2>Cómo funciona el sistema de cuentas</h2>
        <p>
          Circula la idea de que al registrarte compartes tu contraseña de la universidad. No.
          Este post explica, por fases, qué pedimos, para qué y qué nunca pedimos.
        </p>
        <Link href="/blog/cuentas">Leer el post <span aria-hidden="true">↗</span></Link>
      </article>
      <article className="phantom-information-feature">
        <div className="phantom-information-feature-top"><span>En UABC.app</span><span>02</span></div>
        <h2>Un espacio para organizar tu semestre</h2>
        <p>Consulta el ranking de profesores, arma horarios sin choques, comparte publicaciones y encuentra artículos dentro de tu campus.</p>
        <Link href="/#feature-cards">Conoce las funciones <span aria-hidden="true">↗</span></Link>
      </article>
    </MarketingPage>
  );
}
