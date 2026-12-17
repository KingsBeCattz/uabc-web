import type { Metadata } from "next";
import Link from "next/link";
import { MarketingPage } from "@/components/mirage-landing/marketing-page";

export const metadata: Metadata = {
  title: "Notice · UABC.app",
  description: "Aviso sobre los datos y el contenido compartido en UABC.app.",
};

export default function NoticePage() {
  return (
    <MarketingPage section="Terms / Notice" title="Aviso de privacidad" intro="Una vista rápida de la información que compartes al usar UABC.app.">
      <div className="phantom-information-document">
        <section><h2>Tu perfil</h2><p>Guardamos los datos que proporcionas al crear y editar tu cuenta para identificarte y mostrar tu perfil según tus preferencias.</p></section>
        <section><h2>Contenido</h2><p>Las publicaciones, reseñas y artículos que compartes son visibles para la comunidad. Los mensajes privados se muestran a quienes participan en la conversación.</p></section>
        <section><h2>Más información</h2><p>Consulta la <Link href="/privacy">página de privacidad</Link> para ver los datos usados por cada función y cómo contactarnos.</p></section>
      </div>
    </MarketingPage>
  );
}
