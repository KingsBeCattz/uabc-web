const SKIP_TEACHER = /^(por asignar|sin asignar|pendiente|docente|vacante)$/i;
const SCHOOL_PREFIX = /^(?:uabc\s+)*(?:fac(?:ultad)?\.?|escuela)(?:\s+de)?\s+\S+\s+/i;
const HONORIFIC = /^(?:dra?|mtra?|ing|lic|arq|qfb|mtro|mvi|mc|mi|mv|mvt)\.?$/i;

export function teacherIdentity(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
}

export function teacherTokens(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+/g)?.filter((token) => token.length > 1 && !/^\d+$/.test(token) && !HONORIFIC.test(token)) ?? [];
}

/** Drop employee numbers, leftover course titles and school labels glued onto a person. */
export function cleanTeacherName(value: string) {
  let name = value.trim().replace(/\s+/g, " ");
  if (!name || SKIP_TEACHER.test(name)) return "";
  const glued = name.match(/^(.*?)\s+(\d{4,6})\s+(.+)$/);
  if (glued && /[a-záéíóúñ]/i.test(glued[3]) && glued[3].trim().split(/\s+/).length >= 2) {
    name = glued[3].trim();
  } else {
    name = name.replace(/^\d{4,6}\s+/, "");
  }
  name = name.replace(/\b\d{4,6}\b/g, " ").replace(/\s+/g, " ").trim();
  name = name.replace(SCHOOL_PREFIX, "").replace(/^uabc\s+/i, "").trim();
  name = name.replace(/\s+uabc\b.*$/i, "").trim();
  name = name.split(/\s+/).filter((part) => !HONORIFIC.test(part)).join(" ").trim();
  if (!name || SKIP_TEACHER.test(name)) return "";
  return name;
}

/** Stable id for last-first catalog keys and first-last public names. */
export function teacherCluster(value: string) {
  const tokens = [...new Set(teacherTokens(value))];
  return tokens.length >= 2 ? `sig:${tokens.sort().join(" ")}` : `id:${teacherIdentity(value)}`;
}

/** Last-first catalog keys and first-last public names of the same person. */
export function sameTeacher(left: string, right: string) {
  return teacherCluster(left) === teacherCluster(right);
}

/** Match last-first catalog names against first-last student searches. */
export function matchesTeacherQuery(name: string, courses: string[], query: string) {
  const needle = query.trim();
  if (!needle) return false;
  const identity = teacherIdentity(name);
  const compact = teacherIdentity(needle);
  if (identity.includes(compact) || courses.some((course) => teacherIdentity(course).includes(compact))) return true;
  const wanted = teacherTokens(needle);
  if (!wanted.length) return false;
  const haystack = teacherTokens([name, ...courses].join(" "));
  return wanted.every((token) => haystack.some((part) => part === token || part.startsWith(token) || (token.length >= 4 && part.includes(token))));
}
