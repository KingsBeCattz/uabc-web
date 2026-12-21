import { describe, expect, it } from "vitest";
import { assertPublicHttpUrl, firstHttpUrl, previewFallback, splitFeedMarkdown, splitRichText } from "./feed-links";

describe("feed-links", () => {
  it("splits mentions and urls while keeping trailing punctuation outside the link", () => {
    const parts = splitRichText("mira https://uabc.app/horarios. y @diane");
    expect(parts).toEqual([
      { type: "text", value: "mira " },
      { type: "url", value: "https://uabc.app/horarios", href: "https://uabc.app/horarios" },
      { type: "text", value: ". y " },
      { type: "mention", value: "@diane" },
    ]);
  });

  it("parses a safe markdown subset without treating code markers as emphasis", () => {
    const parts = splitFeedMarkdown("hola **bold** y *ital* ~~out~~ `**no**` @diane https://uabc.app");
    expect(parts).toEqual([
      { type: "text", value: "hola " },
      { type: "strong", value: "bold" },
      { type: "text", value: " y " },
      { type: "em", value: "ital" },
      { type: "text", value: " " },
      { type: "strike", value: "out" },
      { type: "text", value: " " },
      { type: "code", value: "**no**" },
      { type: "text", value: " " },
      { type: "mention", value: "@diane" },
      { type: "text", value: " " },
      { type: "url", value: "https://uabc.app", href: "https://uabc.app" },
    ]);
  });

  it("finds the first http url in a post body", () => {
    expect(firstHttpUrl("hola\nhttps://www.instagram.com/nutriendoconleo\ntexto")).toBe("https://www.instagram.com/nutriendoconleo");
    expect(firstHttpUrl("sin enlace @alguien")).toBeNull();
  });

  it("builds a readable fallback from the path", () => {
    expect(previewFallback("https://www.instagram.com/nutriendoconleo")).toEqual({
      url: "https://www.instagram.com/nutriendoconleo",
      host: "instagram.com",
      title: "nutriendoconleo",
    });
  });

  it("rejects private and non-http urls", () => {
    expect(() => assertPublicHttpUrl("ftp://example.com")).toThrow();
    expect(() => assertPublicHttpUrl("http://127.0.0.1/x")).toThrow();
    expect(() => assertPublicHttpUrl("http://192.168.1.4/x")).toThrow();
    expect(() => assertPublicHttpUrl("https://localhost/x")).toThrow();
    expect(assertPublicHttpUrl("https://uabc.app/feed").hostname).toBe("uabc.app");
  });
});
