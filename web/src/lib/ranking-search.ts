import {
  createTeacherQueryIndex,
  createTeacherSeen,
  indexTeacherQueryEntry,
  matchesTeacherQuery,
  teacherIdentity,
  teacherQueryCandidateIds,
  teacherTokens,
  type TeacherQueryIndex,
} from "./teacher-names";

export const RANKING_SEARCH_LIMIT = 8;

export type RankingSearchRecord = {
  key: string;
  name: string;
  catalogKey?: string;
  courses: string[];
  campuses: string[];
  faculties: string[];
  rating: number | null;
  count: number;
};

export type HighlightPart = { text: string; match: boolean };

export type RankingSearchHit = RankingSearchRecord & {
  score: number;
  matchedCourse: string | null;
  nameParts: HighlightPart[];
  detail: string;
  detailParts: HighlightPart[];
};

function fold(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function originalIndexAfterFoldedChars(value: string, foldedCount: number) {
  const nfd = value.normalize("NFD");
  let folded = 0;
  for (let index = 0; index < nfd.length; index++) {
    if (/[\u0300-\u036f]/.test(nfd[index])) continue;
    if (folded === foldedCount) return nfd.slice(0, index).normalize("NFC").length;
    folded++;
  }
  return value.length;
}

function mergeHighlight(parts: HighlightPart[]) {
  const merged: HighlightPart[] = [];
  for (const part of parts) {
    if (!part.text) continue;
    const previous = merged[merged.length - 1];
    if (previous && previous.match === part.match) previous.text += part.text;
    else merged.push({ ...part });
  }
  return merged;
}

/** Bold the query inside a label the way Vercel/Cloudflare typeahead does. */
export function highlightQuery(text: string, query: string): HighlightPart[] {
  const tokens = [...new Set(teacherTokens(query).length ? teacherTokens(query) : fold(query).match(/[a-z0-9]/g) ?? [])]
    .sort((left, right) => right.length - left.length);
  if (!text) return [];
  if (!tokens.length) return [{ text, match: false }];
  const pieces = text.split(/(\s+|[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]+)/);
  const parts: HighlightPart[] = [];
  for (const chunk of pieces) {
    if (!chunk) continue;
    if (!/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]/.test(chunk)) {
      parts.push({ text: chunk, match: false });
      continue;
    }
    const folded = fold(chunk);
    let start = -1;
    let end = -1;
    for (const token of tokens) {
      if (folded.startsWith(token)) {
        start = 0;
        end = originalIndexAfterFoldedChars(chunk, token.length);
        break;
      }
      const at = folded.indexOf(token);
      if (token.length >= 2 && at >= 0) {
        start = originalIndexAfterFoldedChars(chunk, at);
        end = originalIndexAfterFoldedChars(chunk, at + token.length);
        break;
      }
    }
    if (start < 0) {
      parts.push({ text: chunk, match: false });
      continue;
    }
    if (start > 0) parts.push({ text: chunk.slice(0, start), match: false });
    parts.push({ text: chunk.slice(start, end), match: true });
    if (end < chunk.length) parts.push({ text: chunk.slice(end), match: false });
  }
  return mergeHighlight(parts);
}

function firstToken(value: string) {
  return teacherTokens(value)[0] ?? fold(value).replace(/[^a-z0-9]/g, "").slice(0, 1);
}

export function matchesRankingSearchQuery(name: string, courses: string[], query: string, catalogKey = "") {
  const needle = query.trim();
  if (!needle) return false;
  const compact = teacherIdentity(needle);
  if (!compact) return false;
  const names = [name, catalogKey].filter(Boolean);
  if (compact.length === 1) {
    return names.some((label) => firstToken(label).startsWith(compact));
  }
  return names.some((label) => matchesTeacherQuery(label, courses, needle));
}

function matchedCourseFor(record: RankingSearchRecord, query: string) {
  if (teacherIdentity(query).length < 2) return null;
  return record.courses.find((course) => matchesRankingSearchQuery(course, [], query)) ?? null;
}

function nameScore(label: string, wanted: string[], compact: string) {
  if (!label || !compact) return 0;
  const tokens = teacherTokens(label);
  const first = tokens[0] ?? "";
  if (!wanted.length) {
    if (first.startsWith(compact)) return 7000 + Math.round(400 * compact.length / Math.max(first.length, 1));
    return teacherIdentity(label).startsWith(compact) ? 5000 : 0;
  }
  const used = new Set<number>();
  let exact = 0;
  let prefix = 0;
  for (const needle of wanted) {
    let found = -1;
    for (let index = 0; index < tokens.length; index++) {
      if (used.has(index)) continue;
      const token = tokens[index];
      if (token === needle || token.startsWith(needle) || (needle.length >= 4 && token.includes(needle))) {
        found = index;
        if (token === needle) exact++;
        else prefix++;
        break;
      }
    }
    if (found < 0) return 0;
    used.add(found);
  }
  let score = 4000 + exact * 350 + prefix * 160;
  if (first === wanted[0]) score += 2200;
  else if (first.startsWith(wanted[0])) score += 900 + Math.round(400 * wanted[0].length / first.length);
  return score;
}

function scoreRecord(record: RankingSearchRecord, query: string) {
  const compact = teacherIdentity(query);
  const wanted = teacherTokens(query);
  const labels = [record.name, record.catalogKey].filter((label): label is string => Boolean(label));
  const bestName = Math.max(0, ...labels.map((label) => nameScore(label, wanted, compact)));
  const course = matchedCourseFor(record, query);
  const coursePoints = course ? (bestName ? 80 : 1400) : 0;
  return {
    score: bestName + coursePoints + Math.min(record.count, 40) + (record.rating === null ? 0 : 20),
    matchedCourse: course,
  };
}

function compactFaculty(name: string) {
  return name.replace(/^Facultad de(?: la)?\s+/i, "").replace(/^Unidad Universitaria\s+/i, "");
}

function hitDetail(record: RankingSearchRecord, matchedCourse: string | null) {
  const campus = record.campuses.join(", ");
  const faculty = record.faculties[0] ? compactFaculty(record.faculties[0]) : "";
  return [campus, matchedCourse || faculty].filter(Boolean).join(" · ");
}

export type RankingSearchIndex = {
  records: RankingSearchRecord[];
  tokens: TeacherQueryIndex;
};

export function buildRankingSearchIndex(records: RankingSearchRecord[]): RankingSearchIndex {
  const tokens = createTeacherQueryIndex();
  records.forEach((record, id) => {
    indexTeacherQueryEntry(tokens, id, [record.name, record.catalogKey ?? ""].filter(Boolean), record.courses);
  });
  return { records, tokens };
}

function hitsFromRecords(records: Iterable<RankingSearchRecord>, needle: string, limit: number) {
  const seen = createTeacherSeen();
  const hits: RankingSearchHit[] = [];
  for (const record of records) {
    if (!matchesRankingSearchQuery(record.name, record.courses, needle, record.catalogKey)) continue;
    if (seen.checkAndAdd(record.key, record.name, record.catalogKey ?? "")) continue;
    const { score, matchedCourse } = scoreRecord(record, needle);
    const detail = hitDetail(record, matchedCourse);
    hits.push({
      ...record,
      score,
      matchedCourse,
      nameParts: highlightQuery(record.name, needle),
      detail,
      detailParts: highlightQuery(detail, matchedCourse ? needle : ""),
    });
  }
  hits.sort((left, right) => right.score - left.score || left.name.localeCompare(right.name, "es"));
  return hits.slice(0, limit);
}

/** Rank from a precomputed first-token index so the first key does not scan every course. */
export function rankRankingSearchHitsFromIndex(index: RankingSearchIndex, query: string, limit = RANKING_SEARCH_LIMIT): RankingSearchHit[] {
  const needle = query.trim();
  if (!needle) return [];
  const ids = teacherQueryCandidateIds(index.tokens, needle);
  return hitsFromRecords(ids.map((id) => index.records[id]), needle, limit);
}

/** Instant client-side ranking for the campus search typeahead. */
export function rankRankingSearchHits(records: RankingSearchRecord[], query: string, limit = RANKING_SEARCH_LIMIT): RankingSearchHit[] {
  return rankRankingSearchHitsFromIndex(buildRankingSearchIndex(records), query, limit);
}
