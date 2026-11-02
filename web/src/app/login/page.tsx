import { redirect } from "next/navigation";
import { currentAccount } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = (await searchParams).next;
  const destination = next === "/" || (next?.startsWith("/dashboard") && !next.startsWith("//")) ? next : "/dashboard";
  if (await currentAccount()) redirect(destination);
  return (
    <main className="auth-page">
      <div className="auth-wireframe" role="img" aria-label="Estructura de acceso en preparación" />
    </main>
  );
}
