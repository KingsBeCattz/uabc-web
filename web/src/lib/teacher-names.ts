export function teacherIdentity(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
}

export function teacherTokens(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+/g)?.filter((token) => token.length > 1) ?? [];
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
