import { overlaps, toMinutes, type Preferences, type Session } from "../src/lib/scheduler";

export const engine = "UABC Workers";
type Option = { id: string; clave: string; controls: string[]; sessions: Session[]; teachers: string[] };
export type RequestData = {
  courses: { clave: string; materia: string; bundles: Option[] }[];
  preferences: Preferences;
  lostControls: string[];
  confirmed: Record<string, string>;
  previous: Record<string, string>;
  mode: string;
  teacherPreferences: Record<string, { preferred: string[]; vetoed: string[] }>;
};

export async function runSolver(input: RequestData) {
  const { preferences: p, teacherPreferences, confirmed, previous, mode } = input;
  const lost = new Set(input.lostControls);
  const choices = input.courses.map(({ bundles, clave }) => bundles.filter(b =>
    (!confirmed[clave] || confirmed[clave] === b.id) &&
    !b.controls.some(c => lost.has(c)) &&
    !b.teachers.some(t => teacherPreferences[clave]?.vetoed.includes(t)) &&
    b.sessions.every(s => s.dia !== p.blockedDay && s.inicio >= p.start && s.fin <= p.end &&
      !(p.requireFreeBlock && p.freeStart < p.freeEnd && s.inicio < p.freeEnd && p.freeStart < s.fin))
  )).sort((a, b) => a.length - b.length);
  const chosen: Option[] = [];
  function metrics() {
    const days = new Map<string, [number, number]>();
    let occupied = 0, penalty = 0;
    for (const b of chosen) {
      const preferred = teacherPreferences[b.clave]?.preferred;
      if (preferred?.length) {
        const ranks = b.teachers.map(t => preferred.indexOf(t)).filter(rank => rank >= 0);
        penalty += ranks.length ? 15 * Math.min(...ranks) : 45 * preferred.length;
      }
      if (mode === "conservar" && previous[b.clave] && previous[b.clave] !== b.id) penalty += 45;
      for (const s of b.sessions) {
        const start = toMinutes(s.inicio), end = toMinutes(s.fin);
        const [first, last] = days.get(s.dia) ?? [start, end];
        days.set(s.dia, [Math.min(start, first), Math.max(end, last)]);
        occupied += end - start;
      }
    }
    const campusMinutes = [...days.values()].reduce((sum, [a,b]) => sum + b - a, 0);
    const gapMinutes = campusMinutes - occupied;
    return { bundleIds: chosen.map(b => b.id), daysUsed: days.size, campusMinutes, gapMinutes,
      score: 2 * gapMinutes + campusMinutes / 4 + days.size * 30 + penalty };
  }
  const plans: ReturnType<typeof metrics>[] = [];
  let explored = 0, capped = false;
  function visit(depth: number) {
    if (depth === choices.length) {
      const plan = metrics();
      if (plans.length < 5 || plan.score < plans[4].score) {
        plans.push(plan);
        plans.sort((a,b) => a.score - b.score);
        if (plans.length > 5) plans.pop();
      }
      return;
    }
    for (const b of choices[depth]) {
      if (capped || ++explored > 100000) { capped = true; return; }
      if (chosen.some(c => c.sessions.some(s => b.sessions.some(t => overlaps(s,t))))) continue;
      chosen.push(b);
      visit(depth + 1);
      chosen.pop();
    }
  }
  visit(0);
  return JSON.stringify({ plans, explored, capped, explanation: plans.length ? undefined :
    "No encontramos combinaciones con estos filtros. Prueba con otros grupos u horarios." });
}
