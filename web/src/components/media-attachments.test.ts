import { describe, expect, it } from "vitest";
import { mergeAttachedFiles } from "./media-attachments";

describe("mergeAttachedFiles", () => {
  it("acepta imagenes pegadas hasta el limite", () => {
    const image = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], "pegado.png", { type: "image/png" });
    const first = mergeAttachedFiles([], [image]);
    expect(first.error).toBeUndefined();
    expect(first.files).toHaveLength(1);
    const overflow = mergeAttachedFiles([image, image, image], [image]);
    expect(overflow.error).toMatch(/tres archivos/);
    expect(overflow.files).toHaveLength(3);
  });
});
