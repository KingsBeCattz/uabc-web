import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { currentAccount } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = (await searchParams).next;
  const destination = next === "/" || (next?.startsWith("/dashboard") && !next.startsWith("//")) ? next : "/dashboard";
  if (await currentAccount()) redirect(destination);
  return (
    <main className="auth-page">
      <div className="auth-shell">
        <Link href="/" className="auth-back" data-cuelume-navigate="">
          <ArrowLeft size={16} aria-hidden="true" /> Volver al inicio
        </Link>
        <LoginForm next={destination} />
      </div>
    </main>
  );
}
