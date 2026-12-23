import { redirect } from "next/navigation";
import { currentAccount } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; mode?: string }> }) {
  const { next, mode } = await searchParams;
  const allowed = next === "/" || Boolean(next && !next.startsWith("//") && (
    next.startsWith("/dashboard") || /^\/status\/\d+(?:\?comentario=[^#]*)?$/.test(next) ||
    /^\/profile\/[a-z0-9_.-]{1,32}$/i.test(next) || /^\/profesor\/\d{1,12}$/.test(next)
  ));
  const destination = allowed ? next! : "/dashboard";
  const account = await currentAccount();
  if (account) redirect(account.name ? destination : "/bienvenida");
  return (
    <main className="auth-page">
      <LoginForm initialMode={mode === "register" ? "register" : "login"} next={destination} showLocalAdmin={process.env.NODE_ENV === "development"} />
    </main>
  );
}
