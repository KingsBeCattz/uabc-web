import { runSolver, engine } from "@/lib/solver";
import { currentAccount } from "@/lib/auth";
import { bundleTeacherNames, programs, coursesForCareer, maxSelectedCourses, teachersForCourse, type Deviation, type Preferences, type SolveResult } from "@/lib/scheduler";
import { teacherIdentity } from "@/lib/teacher-names";

export const runtime = "nodejs";

type RequestBody = {
  career: string;
  selected: string[];
  preferences: Preferences;
  lostControls: string[];
  confirmed: Record<string, string>;
  previous: Record<string, string>;
  mode: "conservar" | "desde-cero";
  teacherPreferences?: Record<string, { preferred: string[]; vetoed: string[] }>;
};

function validTime(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function validBody(value: unknown): value is RequestBody {
  if (!value || typeof value !== "object") return false;
  const body = value as Partial<RequestBody>;
  const p = body.preferences;
  const days = ["ninguno", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
  if (body.teacherPreferences !== undefined) {
    if (!body.teacherPreferences || typeof body.teacherPreferences !== "object" || Array.isArray(body.teacherPreferences)) return false;
    const entries = Object.entries(body.teacherPreferences);
    if (entries.length > maxSelectedCourses || entries.some(([key, choice]) =>
      !body.selected?.includes(key) || !choice || !Array.isArray(choice.preferred) || !Array.isArray(choice.vetoed)
      || choice.preferred.length > 50 || choice.vetoed.length > 50
      || new Set(choice.preferred).size !== choice.preferred.length
      || [...choice.preferred, ...choice.vetoed].some((name) => typeof name !== "string" || name.length > 120))) return false;
  }
  return typeof body.career === "string" && programs.includes(body.career)
    && Array.isArray(body.selected) && body.selected.length > 0 && body.selected.length <= maxSelectedCourses
    && body.selected.every((key) => typeof key === "string") && new Set(body.selected).size === body.selected.length
    && Boolean(p) && validTime(p?.start) && validTime(p?.end) && validTime(p?.freeStart) && validTime(p?.freeEnd)
    && days.includes(p!.blockedDay!) && typeof p!.requireFreeBlock === "boolean"
    && p!.start! < p!.end! && (!p!.requireFreeBlock || p!.freeStart! < p!.freeEnd!)
    && Array.isArray(body.lostControls) && body.lostControls.length <= 100
    && body.lostControls.every((control) => typeof control === "string")
    && Boolean(body.confirmed) && typeof body.confirmed === "object" && !Array.isArray(body.confirmed)
    && Boolean(body.previous) && typeof body.previous === "object" && !Array.isArray(body.previous)
    && ["conservar", "desde-cero"].includes(body.mode!);
}

export async function POST(request: Request) {
  if (!await currentAccount()) return Response.json({ error: "Inicia sesión para crear tu horario." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "JSON inválido." }, { status: 400 }); }
  if (!validBody(body)) return Response.json({ error: "Solicitud de horario inválida." }, { status: 400 });

  const { career, selected, preferences, lostControls, confirmed, previous, mode, teacherPreferences = {} } = body;
  const catalog = new Map(coursesForCareer(career).map((course) => [course.clave, course]));
  const courses = selected.map((key) => catalog.get(key));
  if (courses.some((course) => !course)) return Response.json({ error: "Hay materias fuera del catálogo." }, { status: 400 });
  const chosenCourses = courses.filter((course) => course !== undefined);
  for (const course of chosenCourses) {
    const available = new Set(teachersForCourse(course).map((teacher) => teacher.name));
    const choice = teacherPreferences[course.clave];
    if (choice && ([...choice.preferred, ...choice.vetoed].some((name) => !available.has(name))
      || choice.preferred.some((name) => choice.vetoed.includes(name)))) {
      return Response.json({ error: "Hay preferencias de docentes fuera de la oferta." }, { status: 400 });
    }
  }
  const bundles = new Map(chosenCourses.flatMap((course) => course.bundles.map((bundle) => [bundle.id, bundle] as const)));
  const payload = {
    courses: chosenCourses.map((course) => {
      const names = new Map(teachersForCourse(course).map((teacher) => [teacherIdentity(teacher.name), teacher.name]));
      return {
        clave: course.clave, materia: course.materia,
        bundles: course.bundles.map((bundle) => ({ id: bundle.id, clave: bundle.clave, controls: bundle.controls, sessions: bundle.sessions,
          teachers: bundleTeacherNames(bundle).map((name) => names.get(teacherIdentity(name)) ?? name) })),
      };
    }),
    preferences, lostControls, confirmed, previous, mode, teacherPreferences,
  };
  try {
    const raw = JSON.parse(await runSolver(payload)) as {
      engine?: SolveResult["engine"];
      plans: { bundleIds: string[]; score: number; gapMinutes: number; campusMinutes: number; daysUsed: number; deviation?: Deviation }[];
      explored: number; capped: boolean; explanation?: string; relaxed?: boolean;
      suggestions?: { removeKeys: string[]; removeNames: string[] }[];
    };
    const result: SolveResult = {
      engine: raw.engine ?? engine, explored: raw.explored, capped: raw.capped,
      explanation: raw.explanation, suggestions: raw.suggestions, relaxed: raw.relaxed,
      plans: raw.plans.map((plan, index) => ({
        id: `plan-${index + 1}`, score: plan.score, gapMinutes: plan.gapMinutes,
        campusMinutes: plan.campusMinutes, daysUsed: plan.daysUsed, deviation: plan.deviation,
        bundles: plan.bundleIds.map((id) => bundles.get(id)).filter((bundle) => bundle !== undefined),
      })),
    };
    return Response.json(result);
  } catch (error) {
    console.error("Schedule solver failed", error);
    return Response.json({ error: "No se pudo calcular el horario. Intenta de nuevo." }, { status: 500 });
  }
}
