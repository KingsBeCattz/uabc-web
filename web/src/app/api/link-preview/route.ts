import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { assertPublicHttpUrl, previewFallback } from "@/lib/feed-links";

export const runtime = "nodejs";

type Preview = {
  url: string;
  host: string;
  title: string;
  description: string | null;
  image: string | null;
  siteName: string | null;
};

function metaContent(html: string, property: string): string | null {
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["'][^>]*>`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${property}["'][^>]*>`, "i"),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return decodeHtml(match[1].trim());
  }
  return null;
}

function decodeHtml(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
}

function titleTag(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return match?.[1] ? decodeHtml(match[1].trim()) : null;
}

function absoluteUrl(base: URL, value: string | null): string | null {
  if (!value) return null;
  try { return new URL(value, base).toString(); }
  catch { return null; }
}

async function readLimitedText(response: Response, limit: number) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < limit) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(value);
    size += value.byteLength;
  }
  await reader.cancel().catch(() => undefined);
  const merged = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk.subarray(0, Math.min(chunk.byteLength, size - offset)), offset);
    offset += chunk.byteLength;
    if (offset >= size) break;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

export async function GET(request: Request) {
  if (!await currentAccount()) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const raw = new URL(request.url).searchParams.get("url")?.trim() ?? "";
  if (!raw || raw.length > 2048) return NextResponse.json({ error: "URL inválida." }, { status: 400 });

  let target: URL;
  try { target = assertPublicHttpUrl(raw); }
  catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "URL inválida." }, { status: 400 });
  }

  const fallback = previewFallback(target.toString());
  const preview: Preview = {
    url: fallback.url,
    host: fallback.host,
    title: fallback.title,
    description: null,
    image: null,
    siteName: null,
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const response = await fetch(target.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        "User-Agent": "UABC.app LinkPreview/1.0 (+https://uabc.app)",
      },
    });
    clearTimeout(timer);
    const finalUrl = response.url ? new URL(response.url) : target;
    try { assertPublicHttpUrl(finalUrl.toString()); }
    catch {
      return NextResponse.json(preview, { headers: { "Cache-Control": "private, max-age=300" } });
    }
    preview.url = finalUrl.toString();
    preview.host = finalUrl.hostname.replace(/^www\./, "");
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !type.includes("text/html")) {
      return NextResponse.json(preview, { headers: { "Cache-Control": "private, max-age=300" } });
    }
    const html = await readLimitedText(response, 250_000);
    preview.title = metaContent(html, "og:title") || metaContent(html, "twitter:title") || titleTag(html) || preview.title;
    preview.description = metaContent(html, "og:description") || metaContent(html, "twitter:description") || metaContent(html, "description");
    preview.image = absoluteUrl(finalUrl, metaContent(html, "og:image") || metaContent(html, "twitter:image"));
    preview.siteName = metaContent(html, "og:site_name");
    if (!preview.title) preview.title = previewFallback(preview.url).title;
  } catch {
    // Keep hostname fallback when the remote page blocks bots or times out.
  }

  return NextResponse.json(preview, { headers: { "Cache-Control": "private, max-age=600" } });
}
