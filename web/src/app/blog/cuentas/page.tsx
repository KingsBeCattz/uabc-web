import type { Metadata } from "next";
import { AccountSystemBlog } from "@/components/mirage-landing/account-system-blog";

export const metadata: Metadata = {
  title: "Cómo funcionan las cuentas · Blog · UABC.app",
  description: "Explicamos el registro de UABC.app: correo institucional, código de verificación y por qué nunca pedimos la contraseña de UABC.",
};

export default function AccountSystemBlogPage() {
  return <AccountSystemBlog />;
}
