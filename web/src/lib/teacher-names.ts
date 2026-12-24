const SKIP_TEACHER = /^(por asignar|sin asignar|pendiente|docente|vacante)$/i;
const SCHOOL_PREFIX = /^(?:uabc\s+)*(?:fac(?:ultad)?\.?|escuela)(?:\s+de)?\s+\S+\s+/i;
const HONORIFICS = new Set([
  "dr", "dra", "mtro", "mtra", "maestro", "maestra",
  "ing", "lic", "arq", "qfb", "qbp", "ocean", "oceano", "oceanologo",
  "mi", "mc", "mv", "mvt", "mvi", "mvz", "me", "md", "msc", "phd",
  "cp", "biol", "psic",
]);

function compactToken(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]/gi, "").toLowerCase();
}

function isHonorific(part: string) {
  const compact = compactToken(part);
  return compact.length > 0 && HONORIFICS.has(compact);
}

function isPunctuation(part: string) {
  return !part.trim() || /^[.\u00b7,;:_/-]+$/.test(part);
}

export function properName(value: string) {
  return value.toLocaleLowerCase("es-MX").replace(/(^|\s)\S/g, (letter) => letter.toLocaleUpperCase("es-MX"));
}

/** Catalog last-first (Apellido Apellido Nombre) to the first-last form students search. */
export function preferGivenNameFirst(name: string, lastFirstHint = name) {
  const cleaned = properName(cleanTeacherName(name) || name);
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length < 3) return cleaned;
  const hint = properName(cleanTeacherName(lastFirstHint) || lastFirstHint);
  if (hint && hint !== cleaned) return cleaned;
  return [...tokens.slice(2), ...tokens.slice(0, 2)].join(" ");
}

export function teacherIdentity(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
}

export function teacherTokens(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+/g)?.filter((token) => token.length > 1 && !/^\d+$/.test(token) && !isHonorific(token)) ?? [];
}

function uniqueTokens(value: string) {
  return [...new Set(teacherTokens(value))];
}

function tokensCompatible(left: string[], right: string[]) {
  if (!left.length || !right.length) return false;
  const a = [...left].sort();
  const b = [...right].sort();
  if (a.join(" ") === b.join(" ") && a.length >= 2) return true;
  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  if (shorter.length < 3 || longer.length === shorter.length) return false;
  const longSet = new Set(longer);
  return shorter.every((token) => longSet.has(token));
}

/** Drop employee numbers, leftover titles, punctuation and school labels glued onto a person. */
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
  name = name.split(/\s+/).filter((part) => !isPunctuation(part) && !isHonorific(part)).join(" ").trim();
  name = name.replace(/^[.\u00b7,;:_/-]+|[.\u00b7,;:_/-]+$/g, "").replace(/\s+/g, " ").trim();
  if (!name || SKIP_TEACHER.test(name)) return "";
  return name;
}

/** Stable id for last-first catalog keys and first-last public names. */
export function teacherCluster(value: string) {
  const tokens = uniqueTokens(value);
  return tokens.length >= 2 ? `sig:${[...tokens].sort().join(" ")}` : `id:${teacherIdentity(value)}`;
}

/** Last-first catalog keys, first-last public names, and title-stripped duplicates of the same person. */
export function sameTeacher(left: string, right: string) {
  return tokensCompatible(uniqueTokens(left), uniqueTokens(right));
}

export function matchingTeacher<T extends { key: string; name: string }>(people: T[], label: string) {
  return people.find((person) => sameTeacher(label, person.key) || sameTeacher(label, person.name));
}

export function createTeacherSeen() {
  const clusters = new Set<string>();
  const tokenIndex = new Map<string, Set<string>>();
  const tokensOf = new Map<string, string[]>();
  function has(label: string) {
    const cluster = teacherCluster(label);
    if (clusters.has(cluster)) return true;
    const tokens = uniqueTokens(label);
    if (tokens.length < 3) return false;
    const counts = new Map<string, number>();
    for (const token of tokens) {
      for (const other of tokenIndex.get(token) ?? []) counts.set(other, (counts.get(other) ?? 0) + 1);
    }
    for (const [other, count] of counts) {
      if (count >= 3 && tokensCompatible(tokens, tokensOf.get(other) ?? [])) return true;
    }
    return false;
  }
  function add(label: string) {
    if (!label) return;
    const cluster = teacherCluster(label);
    if (clusters.has(cluster)) return;
    const tokens = uniqueTokens(label);
    clusters.add(cluster);
    tokensOf.set(cluster, tokens);
    for (const token of tokens) {
      const set = tokenIndex.get(token) ?? new Set();
      set.add(cluster);
      tokenIndex.set(token, set);
    }
  }
  return {
    has,
    add,
    checkAndAdd(...labels: string[]) {
      if (labels.some((label) => label && has(label))) return true;
      for (const label of labels) add(label);
      return false;
    },
  };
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

function pushUniqueIndex(map: Map<string, number[]>, key: string, id: number) {
  if (!key) return;
  const list = map.get(key);
  if (list) {
    if (list[list.length - 1] !== id) list.push(id);
  } else map.set(key, [id]);
}

/** First-character inverted index so typeahead does not scan every name and course. */
export type TeacherQueryIndex = {
  firstToken: Map<string, number[]>;
  anyToken: Map<string, number[]>;
};

export function createTeacherQueryIndex(): TeacherQueryIndex {
  return { firstToken: new Map(), anyToken: new Map() };
}

export function indexTeacherQueryEntry(index: TeacherQueryIndex, id: number, names: string[], courses: string[] = []) {
  for (const name of names) {
    const tokens = teacherTokens(name);
    if (tokens[0]) pushUniqueIndex(index.firstToken, tokens[0][0], id);
    else {
      const compact = teacherIdentity(name);
      if (compact) pushUniqueIndex(index.firstToken, compact[0], id);
    }
    for (const token of tokens) pushUniqueIndex(index.anyToken, token[0], id);
  }
  for (const course of courses) {
    for (const token of teacherTokens(course)) pushUniqueIndex(index.anyToken, token[0], id);
  }
}

export function teacherQueryCandidateIds(index: TeacherQueryIndex, query: string) {
  const needle = query.trim();
  if (!needle) return [];
  const compact = teacherIdentity(needle);
  if (!compact) return [];
  if (compact.length === 1) return index.firstToken.get(compact) ?? [];
  const first = teacherTokens(needle)[0] ?? compact;
  return index.anyToken.get(first[0]) ?? [];
}
