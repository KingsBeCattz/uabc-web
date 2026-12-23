/**
 * Rebuild MisProfesores index subjects from the raw scrape, mapping labels onto
 * official catalog titles and keeping unmatched names that still look like courses.
 *
 * Usage: node --experimental-strip-types --experimental-transform-types scripts/sync-professor-subjects.mts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// Load the TS module graph via Vite (JSON + ESM-friendly) through vitest's resolver.
const { createServer } = await import("vite");
const server = await createServer({
  root,
  configFile: false,
  server: { middlewareMode: true },
  appType: "custom",
  resolve: { alias: { "@": join(root, "src") } },
});
try {
  const mod = await server.ssrLoadModule("/src/lib/professor-courses.ts") as {
    cleanProfessorCourses: (subjects: { name: string; mentions?: number }[]) => string[];
  };
  const { cleanProfessorCourses } = mod;
  const indexPath = join(root, "src/data/misprofesores-uabc-index.json");
  const rawPath = join(root, "src/data/misprofesores-uabc.json");
  type IndexTeacher = {
    id: string;
    name: string;
    subjects: { name: string; mentions?: number }[];
    [key: string]: unknown;
  };
  const teachers = JSON.parse(readFileSync(indexPath, "utf8")) as IndexTeacher[];
  const raw = JSON.parse(readFileSync(rawPath, "utf8")) as {
    professors: { id: string; subjects?: { name: string; mentions?: number }[] }[];
  };
  const rawById = new Map(raw.professors.map((professor) => [professor.id, professor]));
  let teachersWithSubjects = 0;
  let labelsBefore = 0;
  let labelsAfter = 0;

  for (const teacher of teachers) {
    const previous = rawById.get(teacher.id)?.subjects ?? teacher.subjects ?? [];
    labelsBefore += previous.length;
    const mentionByName = new Map<string, number>();
    for (const subject of previous) {
      for (const name of cleanProfessorCourses([subject])) {
        mentionByName.set(name, (mentionByName.get(name) ?? 0) + (subject.mentions ?? 1));
      }
    }
    const cleanedNames = cleanProfessorCourses(previous);
    const next = cleanedNames.map((name) => ({
      name,
      mentions: mentionByName.get(name) ?? 1,
    }));
    labelsAfter += next.length;
    if (next.length) teachersWithSubjects += 1;
    teacher.subjects = next;
  }

  writeFileSync(indexPath, `${JSON.stringify(teachers)}\n`);
  console.log(JSON.stringify({
    teachers: teachers.length,
    teachersWithSubjects,
    labelsBefore,
    labelsAfter,
    labelsRemoved: labelsBefore - labelsAfter,
    indexPath: pathToFileURL(indexPath).pathname,
  }, null, 2));
} finally {
  await server.close();
}
