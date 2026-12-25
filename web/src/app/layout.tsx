import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { GeistSans } from "geist/font/sans";
import { AudioFeedback } from "@/components/audio-feedback";
import { AppTheme } from "@/components/app-theme";
import "./globals.css";
import "./experience.css";
import "./dark.css";
import "./phone.css";
import "@/components/mirage-landing/landing.css";

export const metadata: Metadata = {
  title: "Home · UABC.app",
  icons: {
    icon: [
      { url: "/brand/uabc-icon.svg", type: "image/svg+xml" },
      { url: "/brand/uabc-icon-192.png", sizes: "192x192", type: "image/png" },
    ],
  },
  description: "Consulta profesores y reseñas de estudiantes, y construye horarios sin choques con la oferta 2027-1 de Ingeniería Mexicali y Ciencias Ensenada.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

const themeBootScript = `(function(){try{if((location.pathname.indexOf("/dashboard")===0||location.pathname.indexOf("/admin")===0||location.hostname==="admin.uabc.app"||location.hostname==="admin.localhost"||location.pathname.indexOf("/profile/")===0||location.pathname.indexOf("/profesor/")===0||/^\\/status\\/\\d+$/.test(location.pathname))&&localStorage.getItem("uabc-app-theme")==="dark"){document.documentElement.dataset.appTheme="dark";document.documentElement.dataset.theme="dark";}}catch(e){}})();`;
const shellBootScript = `(function(){try{var ua=navigator.userAgent||"";var cap=Boolean(window.Capacitor)||/Capacitor/i.test(ua);var phone=cap||/iPhone|iPod/i.test(ua)||(/Android/i.test(ua)&&/Mobile/i.test(ua))||(window.matchMedia&&window.matchMedia("(max-width: 700px)").matches);if(phone)document.documentElement.classList.add("native");if(cap)document.documentElement.classList.add("capacitor");if(location.pathname==="/"&&phone)location.replace("/login");}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es" suppressHydrationWarning>
    <body className={GeistSans.className}>
      <Script id="uabc-shell-boot" strategy="beforeInteractive">{shellBootScript}</Script>
      <Script id="uabc-theme-boot" strategy="beforeInteractive">{themeBootScript}</Script>
      <AppTheme />
      <AudioFeedback>{children}</AudioFeedback>
    </body>
  </html>;
}
