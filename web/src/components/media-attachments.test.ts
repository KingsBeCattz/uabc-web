import { describe, expect, it } from "vitest";
import { isPdfFile } from "@/lib/media-mime";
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

  it("acepta un pdf como archivo adjunto", () => {
    const pdf = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], "guia.pdf", { type: "application/pdf" });
    const result = mergeAttachedFiles([], [pdf]);
    expect(result.error).toBeUndefined();
    expect(isPdfFile(result.files[0]!)).toBe(true);
  });
});
