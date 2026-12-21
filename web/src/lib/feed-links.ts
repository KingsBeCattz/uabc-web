const RICH_TOKEN = /(https?:\/\/\S+|@[\w.-]+)/gi;
/** Lightweight markdown plus mentions/urls. Code wins over emphasis; no raw HTML. */
const FEED_MD_TOKEN = /(`[^`\n]+`|\*\*[^*]+?\*\*|~~[^~\n]+?~~|\*[^*\n]+?\*|https?:\/\/\S+|@[\w.-]+)/g;

export type RichPart =
  | { type: "text"; value: string }
  | { type: "url"; value: string; href: string }
  | { type: "mention"; value: string };

export type FeedMdPart =
  | RichPart
  | { type: "code"; value: string }
  | { type: "strong"; value: string }
  | { type: "em"; value: string }
  | { type: "strike"; value: string };

export function normalizeUrlCandidate(raw: string): string {
  return raw.replace(/[),.!?;:]+$/g, "");
}

function pushText(parts: { type: string; value?: string }[], value: string) {
  if (!value) return;
  const last = parts[parts.length - 1];
  if (last?.type === "text" && typeof last.value === "string") last.value += value;
  else parts.push({ type: "text", value });
}

function pushUrl(parts: FeedMdPart[], raw: string) {
  const href = normalizeUrlCandidate(raw);
  const trailing = raw.slice(href.length);
  parts.push({ type: "url", value: href, href });
  pushText(parts, trailing);
}

export function splitRichText(body: string): RichPart[] {
  const parts: RichPart[] = [];
  let cursor = 0;
  for (const match of body.matchAll(RICH_TOKEN)) {
    const value = match[0];
    const index = match.index ?? 0;
    if (index > cursor) pushText(parts, body.slice(cursor, index));
    if (value.startsWith("@")) parts.push({ type: "mention", value });
    else pushUrl(parts, value);
    cursor = index + value.length;
  }
  if (cursor < body.length) pushText(parts, body.slice(cursor));
  return parts.length ? parts : [{ type: "text", value: body }];
}

export function splitFeedMarkdown(body: string): FeedMdPart[] {
  const parts: FeedMdPart[] = [];
  let cursor = 0;
  for (const match of body.matchAll(FEED_MD_TOKEN)) {
    const value = match[0];
    const index = match.index ?? 0;
    if (index > cursor) pushText(parts, body.slice(cursor, index));
    if (value.startsWith("`") && value.endsWith("`")) {
      parts.push({ type: "code", value: value.slice(1, -1) });
    } else if (value.startsWith("**") && value.endsWith("**") && value.length >= 4) {
      parts.push({ type: "strong", value: value.slice(2, -2) });
    } else if (value.startsWith("~~") && value.endsWith("~~") && value.length >= 4) {
      parts.push({ type: "strike", value: value.slice(2, -2) });
    } else if (value.startsWith("*") && value.endsWith("*") && value.length >= 3) {
      parts.push({ type: "em", value: value.slice(1, -1) });
    } else if (value.startsWith("@")) {
      parts.push({ type: "mention", value });
    } else {
      pushUrl(parts, value);
    }
    cursor = index + value.length;
  }
  if (cursor < body.length) pushText(parts, body.slice(cursor));
  return parts.length ? parts : [{ type: "text", value: body }];
}

export function firstHttpUrl(body: string): string | null {
  for (const part of splitRichText(body)) {
    if (part.type === "url") return part.href;
  }
  return null;
}

export function previewFallback(url: string): { url: string; host: string; title: string } {
  try {
    const parsed = new URL(url);
    const path = decodeURIComponent(parsed.pathname.replace(/\/+$/, "")).split("/").filter(Boolean).pop();
    return {
      url: parsed.toString(),
      host: parsed.hostname.replace(/^www\./, ""),
      title: path || parsed.hostname.replace(/^www\./, ""),
    };
  } catch {
    return { url, host: url, title: url };
  }
}

function isPrivateIpv4(hostname: string): boolean {
  const parts = hostname.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b] = parts;
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
}

export function assertPublicHttpUrl(value: string): URL {
  let parsed: URL;
  try { parsed = new URL(value); }
  catch { throw new Error("URL inválida."); }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("Solo se permiten enlaces http(s).");
  if (parsed.username || parsed.password) throw new Error("URL inválida.");
  const host = parsed.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host === "::1"
    || host === "[::1]" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80")
    || isPrivateIpv4(host)) {
    throw new Error("URL no permitida.");
  }
  return parsed;
}
