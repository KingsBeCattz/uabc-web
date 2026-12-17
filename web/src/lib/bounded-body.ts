export class RequestBodyTooLargeError extends Error {
  constructor() { super("La solicitud supera el tamaño permitido."); }
}

function boundedStream(request: Request, maxBytes: number) {
  const length = request.headers.get("content-length");
  if (length && /^\d+$/.test(length) && Number(length) > maxBytes) throw new RequestBodyTooLargeError();
  if (!request.body) return null;
  let received = 0;
  return request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      received += chunk.byteLength;
      if (received > maxBytes) throw new RequestBodyTooLargeError();
      controller.enqueue(chunk);
    },
  }));
}

export async function readBoundedFormData(request: Request, maxBytes: number) {
  return new Response(boundedStream(request, maxBytes), {
    headers: { "content-type": request.headers.get("content-type") ?? "" },
  }).formData();
}

export async function readBoundedJson(request: Request, maxBytes: number) {
  return new Response(boundedStream(request, maxBytes), {
    headers: { "content-type": "application/json" },
  }).json();
}
