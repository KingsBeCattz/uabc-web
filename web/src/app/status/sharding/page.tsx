import type { Metadata } from "next";
import Link from "next/link";
import { MarketingPage } from "@/components/mirage-landing/marketing-page";

export const metadata: Metadata = {
  title: "Infraestructura · UABC.app",
  description: "Workers, Container, datos y servicios de UABC.app y Cima.",
};

const services = [
  { group: "Aplicación", name: "uabc-app", kind: "Worker", description: "Sirve el sitio, la API, el feed, Marketplace, los mensajes y los horarios." },
  { group: "Aplicación", name: "uabc-app-response-store", kind: "Worker", description: "Guarda respuestas de caché para las páginas que pueden reutilizarse." },
  { group: "Horarios", name: "uabc-optimizer", kind: "Worker + Container", description: "Ejecuta el generador con OR-Tools. El Container se inicia cuando recibe una búsqueda y se detiene tras un periodo sin uso." },
  { group: "Datos", name: "uabc-app", kind: "D1", description: "Almacena cuentas, publicaciones, mensajes, reseñas y horarios guardados." },
  { group: "Datos", name: "uabc-app-media", kind: "R2", description: "Almacena fotos y archivos adjuntos." },
  { group: "Datos", name: "Cloudflare Images", kind: "Imágenes", description: "Optimiza las imágenes servidas por la aplicación." },
  { group: "Discord", name: "cima-interactions", kind: "Worker", description: "Ofrece un endpoint de salud y una interacción de prueba. Los comandos del bot aún no usan este Worker." },
  { group: "Discord", name: "Cima", kind: "Bot de Discord", description: "El bot principal mantiene una conexión persistente con Discord para mensajes, voz y eventos del servidor." },
] as const;

export default function ShardingPage() {
  return (
    <MarketingPage section="Status / Sharding" title="Infraestructura" intro="Los servicios que sostienen UABC.app y Cima.">
      <div className="phantom-infrastructure-list">
        {services.map((service) => (
          <article className="phantom-infrastructure-card" key={`${service.group}-${service.name}`}>
            <div className="phantom-infrastructure-meta"><span>{service.group}</span><span>{service.kind}</span></div>
            <h2>{service.name}</h2>
            <p>{service.description}</p>
          </article>
        ))}
      </div>
      <p className="phantom-information-note">Consulta las comprobaciones en vivo en <Link href="/status/uptime">Uptime</Link>.</p>
    </MarketingPage>
  );
}
