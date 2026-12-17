import { describe, expect, it } from "vitest";
import { readBoundedFormData, RequestBodyTooLargeError } from "./bounded-body";

describe("multipart bounds", () => {
  it("rejects an advertised oversized body before reading it", async () => {
    const body = new ReadableStream<Uint8Array>({ pull(controller) { controller.close(); } });
    const request = new Request("http://localhost/upload", {
      method: "POST", body, duplex: "half", headers: { "content-type": "multipart/form-data; boundary=x", "content-length": "200" },
    } as RequestInit);
    await expect(readBoundedFormData(request, 100)).rejects.toBeInstanceOf(RequestBodyTooLargeError);
  });

  it("stops a streamed body that exceeds the limit without trusting its header", async () => {
    const request = new Request("http://localhost/upload", {
      method: "POST", body: "x".repeat(200), headers: { "content-type": "multipart/form-data; boundary=x" },
    });
    await expect(readBoundedFormData(request, 100)).rejects.toBeInstanceOf(RequestBodyTooLargeError);
  });
});
