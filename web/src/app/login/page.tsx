import { redirect } from "next/navigation";
import { currentAccount } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = (await searchParams).next;
  const destination = next === "/" || (next?.startsWith("/dashboard") && !next.startsWith("//")) ? next : "/dashboard";
  if (await currentAccount()) redirect(destination);
  return (
    <main className="auth-page">
      <LoginForm next={destination} />
    </main>
  );
}
