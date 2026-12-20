"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { Button } from "@heroui/react";
import { X } from "lucide-react";

type CropKind = "avatar" | "banner";

const presets: Record<CropKind, { aspect: number; outWidth: number; outHeight: number; label: string }> = {
  avatar: { aspect: 1, outWidth: 512, outHeight: 512, label: "Recortar foto" },
  banner: { aspect: 3, outWidth: 1500, outHeight: 500, label: "Recortar banner" },
};

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("No pudimos cargar la imagen."));
    image.src = url;
  });
}

export function ImageCropDialog({
  file,
  kind,
  onCancel,
  onCropped,
}: {
  file: File;
  kind: CropKind;
  onCancel: () => void;
  onCropped: (file: File) => void;
}) {
  const preset = presets[kind];
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [sourceUrl] = useState(() => URL.createObjectURL(file));
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [frame, setFrame] = useState({ width: 320, height: 320 / preset.aspect });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => () => URL.revokeObjectURL(sourceUrl), [sourceUrl]);

  useEffect(() => {
    let cancelled = false;
    void loadImage(sourceUrl).then((loaded) => {
      if (cancelled) return;
      setImage(loaded);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    }).catch((cause) => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : "No pudimos cargar la imagen.");
    });
    return () => { cancelled = true; };
  }, [sourceUrl]);

  useEffect(() => {
    const node = frameRef.current;
    if (!node) return;
    const sync = () => {
      const width = Math.min(node.clientWidth || 320, 520);
      setFrame({ width, height: width / preset.aspect });
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(node);
    return () => observer.disconnect();
  }, [preset.aspect]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) onCancel(); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; document.removeEventListener("keydown", onKey); };
  }, [busy, onCancel]);

  const minScale = useMemo(() => {
    if (!image) return 1;
    return Math.max(frame.width / image.naturalWidth, frame.height / image.naturalHeight);
  }, [frame.height, frame.width, image]);

  const scale = minScale * zoom;
  const drawn = image ? { width: image.naturalWidth * scale, height: image.naturalHeight * scale } : { width: 0, height: 0 };

  useEffect(() => {
    if (!image) return;
    const maxX = Math.max(0, (drawn.width - frame.width) / 2);
    const maxY = Math.max(0, (drawn.height - frame.height) / 2);
    setOffset((current) => ({
      x: Math.min(maxX, Math.max(-maxX, current.x)),
      y: Math.min(maxY, Math.max(-maxY, current.y)),
    }));
  }, [drawn.height, drawn.width, frame.height, frame.width, image, zoom]);

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!image) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || !image) return;
    const maxX = Math.max(0, (drawn.width - frame.width) / 2);
    const maxY = Math.max(0, (drawn.height - frame.height) / 2);
    setOffset({
      x: Math.min(maxX, Math.max(-maxX, drag.ox + (event.clientX - drag.x))),
      y: Math.min(maxY, Math.max(-maxY, drag.oy + (event.clientY - drag.y))),
    });
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    dragRef.current = null;
  }

  async function confirm() {
    if (!image || busy) return;
    setBusy(true);
    setError("");
    try {
      const canvas = document.createElement("canvas");
      canvas.width = preset.outWidth;
      canvas.height = preset.outHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("No pudimos recortar la imagen.");
      const sourceWidth = frame.width / scale;
      const sourceHeight = frame.height / scale;
      const sourceX = (image.naturalWidth - sourceWidth) / 2 - offset.x / scale;
      const sourceY = (image.naturalHeight - sourceHeight) / 2 - offset.y / scale;
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
      if (!blob) throw new Error("No pudimos guardar el recorte.");
      const base = file.name.replace(/\.[^.]+$/, "") || kind;
      onCropped(new File([blob], `${base}-${kind}.jpg`, { type: "image/jpeg", lastModified: Date.now() }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos recortar la imagen.");
      setBusy(false);
    }
  }

  return createPortal(<div className="image-crop-overlay" role="presentation" onClick={() => { if (!busy) onCancel(); }}>
    <div className="image-crop-dialog" role="dialog" aria-modal="true" aria-label={preset.label} onClick={(event) => event.stopPropagation()}>
      <header className="image-crop-header">
        <button type="button" className="image-crop-close" aria-label="Cancelar" disabled={busy} onClick={onCancel}><X size={18} /></button>
        <strong>{preset.label}</strong>
        <Button type="button" size="sm" variant="primary" isDisabled={!image || busy} onPress={() => void confirm()}>{busy ? "Recortando…" : "Usar"}</Button>
      </header>
      <div className="image-crop-body">
        <div className="image-crop-frame-wrap" ref={frameRef}>
          <div
            className="image-crop-frame"
            data-kind={kind}
            style={{ width: frame.width, height: frame.height }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            {image && <img
              src={sourceUrl}
              alt=""
              draggable={false}
              style={{
                width: drawn.width,
                height: drawn.height,
                transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px)`,
              }}
            />}
          </div>
        </div>
        <label className="image-crop-zoom">
          <span>Zoom</span>
          <input type="range" min={1} max={3} step={0.01} value={zoom} disabled={!image || busy} onChange={(event) => setZoom(Number(event.target.value))} />
        </label>
        <p className="image-crop-hint">Arrastra para encuadrar. La foto se guarda recortada{kind === "avatar" ? " en cuadrado" : " al formato del banner"}.</p>
        {error && <p className="image-crop-error" role="alert">{error}</p>}
      </div>
    </div>
  </div>, document.body);
}
