import MirageLanding from "@/components/mirage-landing/landing";
import { Planner } from "@/app/dashboard/horarios/page";
import "@/components/mirage-landing/landing.css";

export default function HomePage() {
  if (process.env.RUTA_MATERIAS_PREVIEW === "1") {
    return <Planner initialCareer="INGENIERO EN COMPUTACION" />;
  }
  return <MirageLanding />;
}
