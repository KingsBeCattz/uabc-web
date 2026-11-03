import { redirect } from "next/navigation";
import { currentAccount } from "@/lib/auth";
import { WelcomeForm } from "@/components/welcome-form";

export const dynamic = "force-dynamic";

export default async function WelcomePage() {
  const account = await currentAccount();
  if (!account) redirect("/login?mode=register");
  if (account.name) redirect("/dashboard");
  return <main className="auth-page"><WelcomeForm /></main>;
}
