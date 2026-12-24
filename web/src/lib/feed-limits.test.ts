import { describe, expect, it } from "vitest";
import { FEED_POST_BODY_MAX, normalizeFeedBody, normalizeLineEndings } from "./feed-limits";

describe("feed body limits", () => {
  it("folds CRLF so the server count matches a textarea counter", () => {
    const composer = `${"x".repeat(491)}${"\n".repeat(10)}${"x".repeat(491)}`;
    expect(composer.length).toBe(992);
    const wire = composer.replaceAll("\n", "\r\n");
    expect(wire.length).toBe(1002);
    expect(normalizeLineEndings(wire)).toBe(composer);
    expect(normalizeFeedBody(wire).length).toBe(992);
    expect(normalizeFeedBody(wire).length).toBeLessThanOrEqual(FEED_POST_BODY_MAX);
  });

  it("does not count a trailing newline after trim", () => {
    expect(normalizeFeedBody("hola\r\n").length).toBe(4);
  });
});
