import { pdfCourseName } from "./ranking-facets";
import { accentedSubjectTitle, resolveCanonicalSubjectNames, splitSubjectAliases } from "./subjects-catalog";

type Subject = { name: string; mentions?: number };

const JUNK_LABEL = /^(todas|todas las materias|clase|clases|clases particulares|materia|materias|n a|na|uabc|maestro|maestra|profesor|profesora|profesores|please select state)$/;
const INSTITUTION_LABEL = /^(facultad|escuela|campus|unidad academica|instituto|direccion|rectoria)\b/;
const ACCENTED_WORDS: Record<string, string> = {
  algebra: "álgebra",
  administracion: "administración",
  anatomia: "anatomía",
  biologia: "biología",
  bioquimica: "bioquímica",
  calculo: "cálculo",
  comunicacion: "comunicación",
  diseno: "diseño",
  dinamica: "dinámica",
  educacion: "educación",
  estadistica: "estadística",
  etica: "ética",
  fisica: "física",
  gastronomia: "gastronomía",
  ingenieria: "ingeniería",
  ingles: "inglés",
  introduccion: "introducción",
  investigacion: "investigación",
  composicion: "composición",
  matematicas: "matemáticas",
  mecanica: "mecánica",
  metodos: "métodos",
  odontologia: "odontología",
  programacion: "programación",
  psicologia: "psicología",
  quimica: "química",
  sociologia: "sociología",
};

function key(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es-MX").replace(/[^a-z0-9]+/g, " ").trim();
}

const TITLE_PARTICLES = new Set(["a", "al", "con", "de", "del", "e", "el", "en", "la", "las", "los", "o", "para", "por", "sin", "un", "una", "u", "y"]);

function isPlausibleCourseTitle(name: string) {
  const normalized = key(name);
  if (normalized.length < 5) return false;
  if (/^materia \d+$/.test(normalized)) return false;
  if (JUNK_LABEL.test(normalized) || INSTITUTION_LABEL.test(normalized)) return false;
  if (/\b(facultad|escuela) de\b/.test(normalized)) return false;
  const words = normalized.split(" ").filter(Boolean);
  if (words.some((word) => word.length <= 2 && !TITLE_PARTICLES.has(word) && !/^(i|ii|iii|iv|v|vi|vii|viii|ix|x)$/.test(word))) return false;
  if (words.length === 1 && words[0].length < 6) return false;
  return true;
}

function expandCollapsedTaller(name: string) {
  if (/\btaller\b/i.test(name) && /\bde\b/i.test(name)) return name;
  const compact = key(name).replace(/ /g, "");
  const match = compact.match(/^taller(?:de)?([a-z0-9].+)$/);
  if (!match || match[1].length < 4) return name;
  return `Taller de ${displayCourseTitle(match[1])}`;
}

export function displayCourseTitle(value: string) {
  const particles = new Set(["a", "al", "con", "de", "del", "e", "el", "en", "la", "las", "los", "para", "por", "un", "una", "y"]);
  return value.trim().replace(/\s+/g, " ").split(" ").map((word, index) => {
    const lower = word.toLocaleLowerCase("es-MX");
    if (/^(i|ii|iii|iv|v|vi{0,3}|ix|x|xix|xx|xxi|3d)$/i.test(word)) return word.toUpperCase() === "3D" || word.toLowerCase() === "3d" ? "3D" : word.toUpperCase();
    const accented = ACCENTED_WORDS[lower.normalize("NFD").replace(/[\u0300-\u036f]/g, "")] ?? lower;
    if (index && particles.has(accented)) return accented;
    return accented.charAt(0).toLocaleUpperCase("es-MX") + accented.slice(1);
  }).join(" ");
}

/**
 * Expand MisProfesores subject labels to official catalog titles. Keep unmatched
 * labels that still look like course names so profiles are not left empty.
 */
export function cleanProfessorCourses(subjects: Subject[]) {
  const canonical = new Map<string, { name: string; mentions: number }>();
  for (const subject of subjects) {
    const raw = expandCollapsedTaller(subject.name.trim().replace(/\s+/g, " "));
    if (!raw) continue;
    const labels = splitSubjectAliases(raw).flatMap((part) => {
      const resolved = resolveCanonicalSubjectNames(part);
      if (resolved.length) return resolved;
      const accented = accentedSubjectTitle(part);
      if (accented) return [accented];
      return isPlausibleCourseTitle(part) ? [displayCourseTitle(part)] : [];
    });
    if (!labels.length) continue;
    const share = Math.max(1, Math.floor((subject.mentions ?? 0) / Math.max(1, labels.length)));
    for (const name of labels) {
      const normalized = key(name);
      if (normalized.length < 3) continue;
      if (/^materia \d+$/.test(normalized)) continue;
      const previous = canonical.get(normalized);
      const mentions = share || subject.mentions || 0;
      if (!previous || mentions > previous.mentions) {
        canonical.set(normalized, { name, mentions });
      }
    }
  }
  return [...canonical.values()]
    .sort((a, b) => b.mentions - a.mentions || a.name.localeCompare(b.name, "es"))
    .map(({ name }) => name);
}

/** Title-case a schedule label without inventing a different course. */
export function officialCourseTitle(raw: string) {
  const prepared = pdfCourseName(raw);
  if (!prepared) return "";
  return accentedSubjectTitle(prepared) ?? displayCourseTitle(prepared);
}

/** Title-case a public course, mapping typos onto official catalog names. */
export function rankingCourseTitles(raw: string) {
  const prepared = pdfCourseName(raw);
  if (!prepared) return [];
  const cleaned = cleanProfessorCourses([{ name: prepared, mentions: 1 }]);
  if (cleaned.length) return cleaned;
  const titled = officialCourseTitle(prepared);
  return titled.length >= 3 ? [titled] : [];
}
