import MirageLanding from "@/components/mirage-landing/landing";
import { Planner } from "@/app/dashboard/horarios/page";
import { landingRankingPreview } from "@/lib/landing-ranking-preview";

export default function HomePage() {
  if (process.env.RUTA_MATERIAS_PREVIEW === "1") {
    return <Planner />;
  }
  return <MirageLanding rankingPreview={landingRankingPreview()} />;
}
