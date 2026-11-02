import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { currentAccount } from "@/lib/auth";
import { bundleTeacherNames, careers, coursesForCareer, maxSelectedCourses, teachersForCourse, type Deviation, type Preferences, type SolveResult } from "@/lib/scheduler";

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
  const days = ["ninguno", "lunes", "martes", "miercoles", "jueves", "viernes"];
  if (body.teacherPreferences !== undefined) {
    if (!body.teacherPreferences || typeof body.teacherPreferences !== "object" || Array.isArray(body.teacherPreferences)) return false;
    const entries = Object.entries(body.teacherPreferences);
    if (entries.length > maxSelectedCourses || entries.some(([key, choice]) =>
      !body.selected?.includes(key) || !choice || !Array.isArray(choice.preferred) || !Array.isArray(choice.vetoed)
      || choice.preferred.length > 50 || choice.vetoed.length > 50
      || [...choice.preferred, ...choice.vetoed].some((name) => typeof name !== "string" || name.length > 120))) return false;
  }
  return typeof body.career === "string" && careers.includes(body.career)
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

function runPython(payload: unknown): Promise<string> {
  const root = path.resolve(process.cwd(), "..");
  const venv = path.join(root, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
  const python = process.env.PYTHON_BIN || (existsSync(venv) ? venv : process.platform === "win32" ? "python" : "python3");
  return new Promise((resolve, reject) => {
    const child = spawn(python, [path.join(root, "scripts/solve_ortools.py")], { cwd: root, windowsHide: true });
    let output = "";
    let errors = "";
    const timer = setTimeout(() => child.kill(), 20_000);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => { output += chunk; if (output.length > 2_000_000) child.kill(); });
    child.stderr.on("data", (chunk: string) => { errors += chunk; });
    child.on("error", (error) => { clearTimeout(timer); reject(error); });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(output);
      else reject(new Error(errors || `Python exited with code ${code}`));
    });
    child.stdin.end(JSON.stringify(payload));
  });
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
    courses: chosenCourses.map((course) => ({
      clave: course.clave, materia: course.materia,
      bundles: course.bundles.map((bundle) => ({ id: bundle.id, clave: bundle.clave, controls: bundle.controls, sessions: bundle.sessions, teachers: bundleTeacherNames(bundle) })),
    })),
    preferences, lostControls, confirmed, previous, mode, teacherPreferences,
  };
  try {
    const raw = JSON.parse(await runPython(payload)) as {
      plans: { bundleIds: string[]; score: number; gapMinutes: number; campusMinutes: number; daysUsed: number; deviation?: Deviation }[];
      explored: number; capped: boolean; explanation?: string; relaxed?: boolean;
      suggestions?: { removeKeys: string[]; removeNames: string[] }[];
    };
    const result: SolveResult = {
      engine: "Google OR-Tools CP-SAT", explored: raw.explored, capped: raw.capped,
      explanation: raw.explanation, suggestions: raw.suggestions, relaxed: raw.relaxed,
      plans: raw.plans.map((plan, index) => ({
        id: `plan-${index + 1}`, score: plan.score, gapMinutes: plan.gapMinutes,
        campusMinutes: plan.campusMinutes, daysUsed: plan.daysUsed, deviation: plan.deviation,
        bundles: plan.bundleIds.map((id) => bundles.get(id)).filter((bundle) => bundle !== undefined),
      })),
    };
    return Response.json(result);
  } catch (error) {
    console.error("OR-Tools failed", error);
    return Response.json({ error: "No se pudo ejecutar OR-Tools. Revisa el entorno Python y requirements.txt." }, { status: 500 });
  }
}
