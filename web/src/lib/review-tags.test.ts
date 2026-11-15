import { describe, expect, it } from "vitest";
import { parseReviewTags } from "./review-tags";

describe("parseReviewTags", () => {
  it("keeps only unique approved review tags", () => {
    expect(parseReviewTags(JSON.stringify(["Barco", "Barco", "Muchas tareas", "etiqueta inventada", 4]))).toEqual(["Barco", "Muchas tareas"]);
  });

  it("handles older reviews and malformed data", () => {
    expect(parseReviewTags(undefined)).toEqual([]);
    expect(parseReviewTags("not json")).toEqual([]);
  });
});
