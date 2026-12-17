import { coursesForCareer, bundleTeacherNames, overlaps } from "../../src/lib/scheduler";
export default {
  async fetch(_request: Request, env: { OPTIMIZER: Fetcher }) {
    const courses = coursesForCareer("INGENIERO EN COMPUTACION").filter(c => c.bundles.length >= 3).slice(0, 4);
    const payload = {
      courses: courses.map(c => ({ clave: c.clave, materia: c.materia, bundles: c.bundles.map(b => ({
        id: b.id, clave: b.clave, controls: b.controls, sessions: b.sessions, teachers: bundleTeacherNames(b),
      })) })),
      preferences: { start: "07:00", end: "22:00", blockedDay: "ninguno", requireFreeBlock: false, freeStart:"13:00", freeEnd:"14:00" },
    };
    const response = await env.OPTIMIZER.fetch("https://optimizer/solve", {
      method: "POST", body: JSON.stringify(payload),
    });
    if (!response.ok) return response;
    const result = await response.json<{ engine: string; plans: { bundleIds: string[] }[] }>();
    if (result.engine !== "Google OR-Tools CP-SAT" || courses.length !== 4 || !result.plans.length) {
      throw new Error("Expected schedules from CP-SAT");
    }
    for (const plan of result.plans) {
      const bundles = courses.map(c => c.bundles.find(b => plan.bundleIds.includes(b.id)));
      if (plan.bundleIds.length !== courses.length || bundles.some(b => !b)) throw new Error("Missing subject");
      for (const [i, b] of bundles.entries()) {
        if (bundles.slice(i+1).some(other => other!.sessions.some(t => b!.sessions.some(s => overlaps(s,t))))) {
          throw new Error("Overlapping sessions");
        }
      }
    }
    return Response.json({ engine: result.engine, validPlans: result.plans.length });
  },
};
