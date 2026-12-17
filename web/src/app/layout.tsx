import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { AudioFeedback } from "@/components/audio-feedback";
import packageInfo from "../../package.json";
import "./globals.css";
import "./experience.css";
import "@/components/mirage-landing/landing.css";

export const metadata: Metadata = {
  title: "Home · UABC.app",
  icons: { icon: "/uabc-icon.png" },
  description: "Consulta profesores y reseñas de estudiantes, y construye horarios sin choques con la oferta 2027-1 de Ingeniería Mexicali y Ciencias Ensenada.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body className={GeistSans.className}><AudioFeedback>{children}</AudioFeedback><span className="app-version" aria-label={`Versión ${packageInfo.version}`}>v{packageInfo.version}</span></body></html>;
}
