import type { Metadata } from "next";
import Link from "next/link";
import { MarketingPage } from "@/components/mirage-landing/marketing-page";
import "./blog.css";

export const metadata: Metadata = {
  title: "Blog · UABC.app",
  description: "Notas sobre UABC.app. El primer texto responde a la acusación de que pedimos credenciales de la universidad.",
};

const posts = [
  {
    href: "/blog/cuentas",
    date: "21 dic 2026",
    dateTime: "2026-12-21",
    title: "Nos acusan de pedir credenciales de UABC",
    summary: "Qué pedimos al crear una cuenta, qué nunca pedimos y cómo queda guardada la contraseña de esta app.",
  },
];

export default function BlogPage() {
  return (
    <MarketingPage section="Blog" title="Blog" intro="Notas sobre cómo está hecha UABC.app. Cada texto nuevo se suma a esta lista.">
      <div className="blog-list">
        {posts.map((post) => (
          <Link href={post.href} key={post.href}>
            <time dateTime={post.dateTime}>{post.date}</time>
            <span>
              <h2>{post.title}</h2>
              <p>{post.summary}</p>
            </span>
          </Link>
        ))}
      </div>
    </MarketingPage>
  );
}
