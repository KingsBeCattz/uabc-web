import type { Metadata } from "next";
import Link from "next/link";
import { MarketingPage } from "@/components/mirage-landing/marketing-page";

export const metadata: Metadata = {
  title: "Agreement · UABC.app",
  description: "Acuerdo de uso de UABC.app.",
};

export default function AgreementPage() {
  return (
    <MarketingPage section="Terms / Agreement" title="Acuerdo de uso" intro="Lo esencial para compartir y participar en UABC.app.">
      <div className="phantom-information-document">
        <section><h2>Participación</h2><p>Usa tu cuenta para compartir contenido propio y trata con respeto a los demás miembros de la comunidad. Evita suplantaciones, acoso y la divulgación de información privada de otras personas.</p></section>
        <section><h2>Información y compras</h2><p>Confirma los horarios académicos en los canales oficiales. Si compras o vendes un artículo, acuerda la operación directamente con la otra persona; UABC.app no procesa pagos.</p></section>
        <section><h2>Términos completos</h2><p>Lee los <Link href="/terms">términos de uso</Link> antes de publicar o realizar una transacción.</p></section>
      </div>
    </MarketingPage>
  );
}
