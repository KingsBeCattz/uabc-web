import { redirect } from "next/navigation";
import { currentAccount } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; mode?: string }> }) {
  const { next, mode } = await searchParams;
  const destination = next === "/" || (next?.startsWith("/dashboard") && !next.startsWith("//")) ? next : "/dashboard";
  const account = await currentAccount();
  if (account) redirect(account.name ? destination : "/bienvenida");
  return (
    <main className="auth-page">
      <LoginForm initialMode={mode === "register" ? "register" : "login"} next={destination} showLocalAdmin={process.env.NODE_ENV === "development"} />
    </main>
  );
}
