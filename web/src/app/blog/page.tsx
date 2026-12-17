import type { Metadata } from "next";
import Link from "next/link";
import { MarketingPage } from "@/components/mirage-landing/marketing-page";

export const metadata: Metadata = {
  title: "Blog · UABC.app",
  description: "Novedades y notas sobre UABC.app.",
};

export default function BlogPage() {
  return (
    <MarketingPage section="Blog" title="Lo que estamos construyendo" intro="Noticias y notas sobre las herramientas de UABC.app para la comunidad estudiantil.">
      <article className="phantom-information-feature">
        <div className="phantom-information-feature-top"><span>En UABC.app</span><span>01</span></div>
        <h2>Un espacio para organizar tu semestre</h2>
        <p>Consulta el ranking de profesores, arma horarios sin choques, comparte publicaciones y encuentra artículos dentro de tu campus. Seguimos reuniendo estas herramientas en un solo lugar para que planear el semestre sea más sencillo.</p>
        <Link href="/#feature-cards">Conoce las funciones <span aria-hidden="true">↗</span></Link>
      </article>
      <div className="phantom-information-note">Publicaremos aquí las próximas novedades del proyecto.</div>
    </MarketingPage>
  );
}
