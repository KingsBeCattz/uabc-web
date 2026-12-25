export function isImageMime(mime: string) {
  return mime.startsWith("image/");
}

export function isPdfMime(mime: string) {
  return mime === "application/pdf";
}

export function isVisualMime(mime: string) {
  return isImageMime(mime) || isPdfMime(mime);
}

export function isPdfFile(file: Pick<File, "type" | "name">) {
  return isPdfMime(file.type) || /\.pdf$/i.test(file.name);
}

export function mediaUrl(id: string) {
  return `/api/media/${encodeURIComponent(id)}`;
}

export function mediaContentDisposition(mime: string, filename: string) {
  const mode = isVisualMime(mime) ? "inline" : "attachment";
  return `${mode}; filename*=UTF-8''${encodeURIComponent(filename)}`;
}
