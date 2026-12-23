import { notFound } from "next/navigation";
import { rankingProfessors } from "@/lib/professors";
import { publicProfessorIndex } from "@/lib/public-professors";
import { professorNumber } from "@/lib/dashboard-routes";
import { renderDashboardRoute } from "@/lib/dashboard-page";

const professorKeys = [
  ...rankingProfessors.map((professor) => professor.key),
  ...publicProfessorIndex.map((professor) => `misprofesores:${professor.id}`),
];
const professorsByNumber = new Map(professorKeys.map((key) => [professorNumber(key), key]));

export default async function ProfessorPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  if (!/^\d{1,12}$/.test(number)) notFound();
  const key = professorsByNumber.get(number);
  if (!key) notFound();
  return renderDashboardRoute({ kind: "professor", id: key });
}
