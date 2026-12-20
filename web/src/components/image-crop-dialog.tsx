"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { Button } from "@heroui/react";
import { X } from "lucide-react";

type CropKind = "avatar" | "banner";
type Handle = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";
type CropRect = { x: number; y: number; width: number; height: number };

const presets: Record<CropKind, { aspect: number; outWidth: number; outHeight: number; label: string }> = {
  avatar: { aspect: 1, outWidth: 512, outHeight: 512, label: "Recortar foto" },
  banner: { aspect: 3, outWidth: 1500, outHeight: 500, label: "Recortar banner" },
};

const handles: Handle[] = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];
const minCrop = 72;

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("No pudimos cargar la imagen."));
    image.src = url;
  });
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function fitCrop(stage: { width: number; height: number }, aspect: number): CropRect {
  const maxWidth = Math.max(minCrop, stage.width * 0.92);
  const maxHeight = Math.max(minCrop / aspect, stage.height * 0.86);
  let width = maxWidth;
  let height = width / aspect;
  if (height > maxHeight) {
    height = maxHeight;
    width = height * aspect;
  }
  return {
    width,
    height,
    x: (stage.width - width) / 2,
    y: (stage.height - height) / 2,
  };
}

function resizeCrop(crop: CropRect, handle: Handle, dx: number, dy: number, aspect: number, stage: { width: number; height: number }): CropRect {
  let { x, y, width, height } = crop;
  const right = x + width;
  const bottom = y + height;
  const useX = handle.includes("e") || handle.includes("w");
  const useY = handle.includes("n") || handle.includes("s");

  if (handle === "e" || handle === "w") {
    if (handle === "e") width = clamp(width + dx, minCrop, stage.width - x);
    else {
      const nextX = clamp(x + dx, 0, right - minCrop);
      width = right - nextX;
      x = nextX;
    }
    height = width / aspect;
    y = clamp(y + (crop.height - height) / 2, 0, stage.height - height);
  } else if (handle === "n" || handle === "s") {
    if (handle === "s") height = clamp(height + dy, minCrop / aspect, stage.height - y);
    else {
      const nextY = clamp(y + dy, 0, bottom - minCrop / aspect);
      height = bottom - nextY;
      y = nextY;
    }
    width = height * aspect;
    x = clamp(x + (crop.width - width) / 2, 0, stage.width - width);
  } else {
    if (useX && handle.includes("e")) width = width + dx;
    if (useX && handle.includes("w")) {
      x += dx;
      width -= dx;
    }
    if (useY && handle.includes("s")) height = height + dy;
    if (useY && handle.includes("n")) {
      y += dy;
      height -= dy;
    }
    if (Math.abs(dx) * aspect >= Math.abs(dy)) height = width / aspect;
    else width = height * aspect;
    if (handle.includes("w")) x = right - width;
    if (handle.includes("n")) y = bottom - height;
    width = clamp(width, minCrop, stage.width);
    height = width / aspect;
    if (height > stage.height) {
      height = stage.height;
      width = height * aspect;
    }
    x = clamp(handle.includes("w") ? right - width : x, 0, stage.width - width);
    y = clamp(handle.includes("n") ? bottom - height : y, 0, stage.height - height);
  }

  width = clamp(width, minCrop, stage.width);
  height = width / aspect;
  if (height > stage.height) {
    height = stage.height;
    width = height * aspect;
  }
  x = clamp(x, 0, stage.width - width);
  y = clamp(y, 0, stage.height - height);
  return { x, y, width, height };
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
  const stageRef = useRef<HTMLDivElement>(null);
  const interaction = useRef<
    | { type: "pan"; x: number; y: number; ox: number; oy: number }
    | { type: "move"; x: number; y: number; crop: CropRect }
    | { type: "resize"; x: number; y: number; crop: CropRect; handle: Handle }
    | null
  >(null);
  const [sourceUrl] = useState(() => URL.createObjectURL(file));
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState({ width: 520, height: 320 });
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, width: 320, height: 320 / preset.aspect });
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
    const node = stageRef.current;
    if (!node) return;
    const sync = () => {
      const width = Math.max(280, node.clientWidth || 520);
      const height = Math.max(220, Math.min(380, Math.round(width * 0.62)));
      const next = { width, height };
      setStage(next);
      setCrop(fitCrop(next, preset.aspect));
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

  // Cover the crop frame (not the whole stage) so zoom=1 is not over-zoomed.
  const coverCropScale = useMemo(() => {
    if (!image) return 1;
    const fitted = fitCrop(stage, preset.aspect);
    return Math.max(fitted.width / image.naturalWidth, fitted.height / image.naturalHeight);
  }, [image, preset.aspect, stage]);

  // Allow zooming out until the full image fits in the stage.
  const containStageScale = useMemo(() => {
    if (!image) return 1;
    return Math.min(stage.width / image.naturalWidth, stage.height / image.naturalHeight);
  }, [image, stage.height, stage.width]);

  const minZoom = Math.min(1, containStageScale / Math.max(coverCropScale, 1e-6));
  const scale = coverCropScale * zoom;
  const drawn = image ? { width: image.naturalWidth * scale, height: image.naturalHeight * scale } : { width: 0, height: 0 };
  const imageLeft = (stage.width - drawn.width) / 2 + offset.x;
  const imageTop = (stage.height - drawn.height) / 2 + offset.y;

  function clampOffset(next: { x: number; y: number }, nextCrop = crop, size = drawn) {
    const baseLeft = (stage.width - size.width) / 2;
    const baseTop = (stage.height - size.height) / 2;
    const minX = nextCrop.x + nextCrop.width - baseLeft - size.width;
    const maxX = nextCrop.x - baseLeft;
    const minY = nextCrop.y + nextCrop.height - baseTop - size.height;
    const maxY = nextCrop.y - baseTop;
    return {
      x: size.width <= nextCrop.width ? (nextCrop.x + nextCrop.width / 2 - baseLeft - size.width / 2) : clamp(next.x, minX, maxX),
      y: size.height <= nextCrop.height ? (nextCrop.y + nextCrop.height / 2 - baseTop - size.height / 2) : clamp(next.y, minY, maxY),
    };
  }

  useEffect(() => {
    setZoom((current) => clamp(current, minZoom, 3));
  }, [minZoom]);

  useEffect(() => {
    if (!image) return;
    setOffset((current) => clampOffset(current, crop, drawn));
  }, [crop, drawn.height, drawn.width, image, stage.height, stage.width]);

  function onStagePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!image || busy) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    interaction.current = { type: "pan", x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
  }

  function onCropPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!image || busy) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    interaction.current = { type: "move", x: event.clientX, y: event.clientY, crop };
  }

  function onHandlePointerDown(handle: Handle, event: ReactPointerEvent<HTMLSpanElement>) {
    if (!image || busy) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    interaction.current = { type: "resize", x: event.clientX, y: event.clientY, crop, handle };
  }

  function onPointerMove(event: ReactPointerEvent<HTMLElement>) {
    const active = interaction.current;
    if (!active || !image) return;
    const dx = event.clientX - active.x;
    const dy = event.clientY - active.y;
    if (active.type === "pan") {
      setOffset(clampOffset({ x: active.ox + dx, y: active.oy + dy }));
      return;
    }
    if (active.type === "move") {
      setCrop({
        ...active.crop,
        x: clamp(active.crop.x + dx, 0, stage.width - active.crop.width),
        y: clamp(active.crop.y + dy, 0, stage.height - active.crop.height),
      });
      return;
    }
    setCrop(resizeCrop(active.crop, active.handle, dx, dy, preset.aspect, stage));
  }

  function onPointerUp(event: ReactPointerEvent<HTMLElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    interaction.current = null;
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
      const sourceX = (crop.x - imageLeft) / scale;
      const sourceY = (crop.y - imageTop) / scale;
      const sourceWidth = crop.width / scale;
      const sourceHeight = crop.height / scale;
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
        <div
          className="image-crop-stage"
          ref={stageRef}
          data-kind={kind}
          style={{ height: stage.height }}
          onPointerDown={onStagePointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {image && <img
            className="image-crop-source"
            src={sourceUrl}
            alt=""
            draggable={false}
            style={{
              width: drawn.width,
              height: drawn.height,
              transform: `translate(${imageLeft}px, ${imageTop}px)`,
            }}
          />}
          <div
            className="image-crop-box"
            data-kind={kind}
            style={{ width: crop.width, height: crop.height, transform: `translate(${crop.x}px, ${crop.y}px)` }}
            onPointerDown={onCropPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <span className="image-crop-grid" aria-hidden="true" />
            {handles.map((handle) => <span
              key={handle}
              className="image-crop-handle"
              data-handle={handle}
              onPointerDown={(event) => onHandlePointerDown(handle, event)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            />)}
          </div>
        </div>
        <label className="image-crop-zoom">
          <span>Zoom</span>
          <input type="range" min={minZoom} max={3} step={0.01} value={zoom} disabled={!image || busy} onChange={(event) => setZoom(Number(event.target.value))} />
        </label>
        <p className="image-crop-hint">Arrastra la imagen o el recorte, usa las esquinas y lados para ajustar el tamaño.</p>
        {error && <p className="image-crop-error" role="alert">{error}</p>}
      </div>
    </div>
  </div>, document.body);
}
