import type { Metadata } from "next";
import { MarketingPage } from "@/components/mirage-landing/marketing-page";
import { ServiceStatus } from "@/components/mirage-landing/service-status";

export const metadata: Metadata = {
  title: "Uptime · UABC.app",
  description: "Disponibilidad actual del sitio y la base de datos de UABC.app.",
};

export default function UptimePage() {
  return (
    <MarketingPage section="Status / Uptime" title="Disponibilidad" intro="Consulta en vivo si el sitio y la base de datos responden.">
      <ServiceStatus />
      <div className="phantom-information-note">Esta comprobación muestra el estado actual; todavía no incluye un historial de disponibilidad.</div>
    </MarketingPage>
  );
}
