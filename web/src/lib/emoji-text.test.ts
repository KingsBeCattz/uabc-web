import { describe, expect, it } from "vitest";
import { isEmojiOnlyText } from "@/lib/emoji-text";

describe("isEmojiOnlyText", () => {
  it("accepts one or more emoji", () => {
    expect(isEmojiOnlyText("🥺")).toBe(true);
    expect(isEmojiOnlyText("🥺🥺")).toBe(true);
    expect(isEmojiOnlyText("❤️")).toBe(true);
    expect(isEmojiOnlyText("🇲🇽")).toBe(true);
    expect(isEmojiOnlyText("  👋 🙂 ")).toBe(true);
  });

  it("rejects text or mixed content", () => {
    expect(isEmojiOnlyText("hola")).toBe(false);
    expect(isEmojiOnlyText("hola 🥺")).toBe(false);
    expect(isEmojiOnlyText("e")).toBe(false);
    expect(isEmojiOnlyText("")).toBe(false);
    expect(isEmojiOnlyText("   ")).toBe(false);
  });
});
