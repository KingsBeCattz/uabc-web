import type { Metadata } from "next";
import Link from "next/link";
import { MarketingPage } from "@/components/mirage-landing/marketing-page";

export const metadata: Metadata = {
  title: "Sharding · UABC.app",
  description: "Información sobre el almacenamiento de datos de UABC.app.",
};

export default function ShardingPage() {
  return (
    <MarketingPage section="Status / Sharding" title="Datos e infraestructura" intro="Cómo se almacenan los datos que utiliza UABC.app.">
      <div className="phantom-information-document">
        <section><h2>Datos de la aplicación</h2><p>Las cuentas, publicaciones, mensajes y horarios se guardan en Cloudflare D1. Esta página no presenta métricas por partición.</p></section>
        <section><h2>Archivos</h2><p>Las imágenes y los archivos adjuntos se almacenan por separado en Cloudflare R2.</p></section>
        <section><h2>Disponibilidad</h2><p>Para comprobar si la base de datos responde ahora, visita <Link href="/status/uptime">Uptime</Link>.</p></section>
      </div>
    </MarketingPage>
  );
}
