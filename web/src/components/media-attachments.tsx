"use client";

import { useEffect, useState } from "react";
import { FileText, ImagePlus, Paperclip, X } from "lucide-react";
import { Button } from "@heroui/react";
import type { MediaItem } from "@/lib/media";

const fileAccept = ".pdf,.txt,.docx,.xlsx,.pptx,.zip";

export function MediaFilesPicker({ files, onChange, compact = false }: { files: File[]; onChange: (files: File[]) => void; compact?: boolean }) {
  const [previews, setPreviews] = useState<string[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    const urls = files.map(file => file.type.startsWith("image/") ? URL.createObjectURL(file) : "");
    setPreviews(urls);
    return () => urls.forEach(url => { if (url) URL.revokeObjectURL(url); });
  }, [files]);
  const add = (selected: FileList | null) => {
    if (!selected) return;
    const next = [...files, ...Array.from(selected)];
    if (next.length > 3) { setError("Puedes adjuntar hasta tres archivos."); return; }
    if (next.some(file => file.size > (file.type.startsWith("image/") ? 5_000_000 : 10_000_000))) { setError("Las fotos admiten hasta 5 MB y los archivos hasta 10 MB."); return; }
    setError("");
    onChange(next);
  };
  return <div className={`media-picker${compact ? " is-compact" : ""}`}>
    <div className="media-picker-actions">
      <label className="media-picker-button"><ImagePlus size={17} /><span>Foto</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={files.length >= 3} onChange={event => { add(event.target.files); event.target.value = ""; }} /></label>
      <label className="media-picker-button"><Paperclip size={17} /><span>Archivo</span><input type="file" accept={fileAccept} multiple disabled={files.length >= 3} onChange={event => { add(event.target.files); event.target.value = ""; }} /></label>
    </div>
    {files.length > 0 && <div className="media-picker-previews">{files.map((file, index) => <div className="media-picker-preview" key={`${file.name}-${index}`}>
      {previews[index] ? <img src={previews[index]} alt="" /> : <FileText size={20} />}
      <span title={file.name}>{file.name}</span>
      <Button variant="ghost" size="sm" isIconOnly aria-label={`Quitar ${file.name}`} onPress={() => onChange(files.filter((_, fileIndex) => fileIndex !== index))}><X size={14} /></Button>
    </div>)}</div>}
    {error && <p className="media-picker-error" role="alert">{error}</p>}
  </div>;
}

export function MediaGallery({ json }: { json?: string | null }) {
  let items: MediaItem[] = [];
  try { items = JSON.parse(json || "[]") as MediaItem[]; } catch { return null; }
  if (!items.length) return null;
  const images = items.filter(item => item.mime.startsWith("image/"));
  const documents = items.filter(item => !item.mime.startsWith("image/"));
  return <div className="media-gallery">
    {images.length > 0 && <div className="media-gallery-images" data-count={images.length}>{images.map(item => <a href={`/api/media/${encodeURIComponent(item.id)}`} target="_blank" rel="noreferrer" key={item.id} aria-label={`Abrir ${item.filename}`}><img src={`/api/media/${encodeURIComponent(item.id)}`} alt={item.filename} loading="lazy" /></a>)}</div>}
    {documents.length > 0 && <div className="media-gallery-files">{documents.map(item => <a href={`/api/media/${encodeURIComponent(item.id)}`} key={item.id} download={item.filename}><FileText size={17} /><span>{item.filename}</span><small>{(item.size / 1024).toFixed(0)} KB</small></a>)}</div>}
  </div>;
}
