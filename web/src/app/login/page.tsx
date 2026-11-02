import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAccount } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = (await searchParams).next;
  const destination = next === "/" || (next?.startsWith("/dashboard") && !next.startsWith("//")) ? next : "/dashboard";
  if (await currentAccount()) redirect(destination);
  return <main className="auth-page"><header className="auth-header"><Link href="/" className="site-brand"><span className="brand-mark">r</span><span>ruta<span className="brand-dot">.</span></span></Link><Link href="/" className="text-link">← Volver al inicio</Link></header><LoginForm next={destination} /></main>;
}
