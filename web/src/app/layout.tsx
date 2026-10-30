import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ruta · Planificador de horarios UABC",
  description: "Explora la oferta histórica 2024-2 y construye horarios sin choques.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body>{children}</body></html>;
}
