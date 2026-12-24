import { describe, expect, it } from "vitest";
import { insertAtRange } from "./caret-text";

describe("insertAtRange", () => {
  it("inserts in the middle and places the caret after the insert", () => {
    expect(insertAtRange("hola mundo", "🎉", { start: 5, end: 5 }, 100)).toEqual({
      value: "hola 🎉mundo",
      caret: 7,
    });
  });

  it("replaces a selected range", () => {
    expect(insertAtRange("hola mundo", "x", { start: 5, end: 10 }, 100)).toEqual({
      value: "hola x",
      caret: 6,
    });
  });

  it("appends when no range was saved", () => {
    expect(insertAtRange("hola", "!", null, 100)).toEqual({ value: "hola!", caret: 5 });
  });

  it("clips to max without moving past the end", () => {
    expect(insertAtRange("abcd", "xy", { start: 2, end: 2 }, 5)).toEqual({
      value: "abxyc",
      caret: 4,
    });
  });
});
