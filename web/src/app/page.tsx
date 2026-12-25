import MirageLanding from "@/components/mirage-landing/landing";
import { Planner } from "@/app/dashboard/horarios/page";
import { currentAccount } from "@/lib/auth";
import { landingRankingPreview } from "@/lib/landing-ranking-preview";
import { isProductShellUserAgent } from "@/lib/product-shell";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export default async function HomePage() {
  if (process.env.RUTA_MATERIAS_PREVIEW === "1") {
    return <Planner />;
  }
  const ua = (await headers()).get("user-agent") ?? "";
  if (isProductShellUserAgent(ua)) {
    const account = await currentAccount();
    if (account) redirect(account.name ? "/dashboard" : "/bienvenida");
    redirect("/login");
  }
  return <MirageLanding rankingPreview={landingRankingPreview()} />;
}
