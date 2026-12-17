import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { AudioFeedback } from "@/components/audio-feedback";
import "./globals.css";
import "./experience.css";
import "@/components/mirage-landing/landing.css";

export const metadata: Metadata = {
  title: "Home · UABC.app",
  icons: { icon: { url: "/uabc-icon-green.svg", type: "image/svg+xml" } },
  description: "Consulta profesores y reseñas de estudiantes, y construye horarios sin choques con la oferta 2027-1 de Ingeniería Mexicali y Ciencias Ensenada.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body className={GeistSans.className}><AudioFeedback>{children}</AudioFeedback></body></html>;
}
