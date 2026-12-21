import type { Metadata } from "next";
import { AccountSystemBlog } from "@/components/mirage-landing/account-system-blog";

export const metadata: Metadata = {
  title: "Nos acusan de pedir credenciales de UABC · Blog · UABC.app",
  description: "Recibimos acusaciones de que pedimos credenciales oficiales de UABC. Qué pedimos al registrarte, qué no pedimos y cómo se guarda.",
};

export default function AccountSystemBlogPage() {
  return <AccountSystemBlog />;
}
