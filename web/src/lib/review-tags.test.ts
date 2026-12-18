import { describe, expect, it } from "vitest";
import { canonicalReviewTag, parseReviewTags } from "./review-tags";

describe("parseReviewTags", () => {
  it("keeps only unique approved review tags", () => {
    expect(parseReviewTags(JSON.stringify(["Barco", "Barco", "Muchas tareas", "etiqueta inventada", 4]))).toEqual(["Barco", "Muchas tareas"]);
  });

  it("handles older reviews and malformed data", () => {
    expect(parseReviewTags(undefined)).toEqual([]);
    expect(parseReviewTags("not json")).toEqual([]);
  });

  it("uses one label for equivalent imported tags", () => {
    expect(canonicalReviewTag("Deja trabajos largos")).toBe("Muchas tareas");
    expect(canonicalReviewTag("Los exámenes son difíciles")).toBe("Exámenes difíciles");
    expect(canonicalReviewTag("Las clases son largas")).toBe("Clases largas");
  });
});
