"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, X } from "lucide-react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";

export type PdfSource = File | string;

const workerSrc = "/pdf.worker.min.mjs";
const documentCache = new Map<string, Promise<PDFDocumentProxy>>();
const cacheLimit = 8;

function sourceKey(source: PdfSource) {
  return typeof source === "string" ? `url:${source}` : `file:${source.name}:${source.size}:${source.lastModified}`;
}

async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;
  return pdfjs;
}

function loadOptions() {
  return {
    disableRange: true,
    disableStream: true,
    disableAutoFetch: true,
    useWasm: false,
    verbosity: 0,
  };
}

async function loadPdfDocument(source: PdfSource) {
  const pdfjs = await loadPdfjs();
  const options = loadOptions();
  const task = typeof source === "string"
    ? pdfjs.getDocument({ ...options, url: source, withCredentials: true })
    : pdfjs.getDocument({ ...options, data: new Uint8Array(await source.arrayBuffer()) });
  return task.promise;
}

export function getPdfDocument(source: PdfSource) {
  const key = sourceKey(source);
  const cached = documentCache.get(key);
  if (cached) return cached;
  const pending = loadPdfDocument(source).catch((error) => {
    documentCache.delete(key);
    throw error;
  });
  documentCache.set(key, pending);
  if (documentCache.size > cacheLimit) {
    const oldest = documentCache.keys().next().value;
    if (oldest && oldest !== key) documentCache.delete(oldest);
  }
  return pending;
}

export function pageCountLabel(count: number) {
  return count === 1 ? "1 pág." : `${count} págs.`;
}

async function renderPdfPage(pdf: PDFDocumentProxy, pageNumber: number, canvas: HTMLCanvasElement, cssWidth: number) {
  const page = await pdf.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const width = Math.max(1, cssWidth);
  const dpr = Math.min(typeof window === "undefined" ? 1 : window.devicePixelRatio || 1, 2);
  const viewport = page.getViewport({ scale: (width / base.width) * dpr });
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
  canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
  const task = page.render({ canvas, viewport });
  await task.promise;
  return { width: base.width, height: base.height };
}

function usePdfVisible(rootMargin: string) {
  const node = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = node.current;
    if (!el || visible) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setVisible(true);
    }, { rootMargin });
    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin, visible]);
  return { node, visible };
}

export function PdfPagePreview({ source, filename, maxWidth = 640 }: { source: PdfSource; filename: string; maxWidth?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { node, visible } = usePdfVisible("160px");
  const [pages, setPages] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    (async () => {
      const pdf = await getPdfDocument(source);
      if (cancelled) return;
      setPages(pdf.numPages);
      await renderPdfPage(pdf, 1, canvas, maxWidth);
    })().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => { cancelled = true; };
  }, [maxWidth, source, visible]);

  return <div className="pdf-thumb" ref={node} data-pages={pages ?? undefined} data-failed={failed || undefined}>
    {failed ? <span className="pdf-thumb-fallback">{filename}</span> : <canvas ref={canvasRef} aria-hidden="true" />}
    {!failed && pages != null && <span className="pdf-thumb-badge">{pageCountLabel(pages)}</span>}
  </div>;
}

function PdfViewerPage({ pdf, pageNumber, width }: { pdf: PDFDocumentProxy; pageNumber: number; width: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { node, visible } = usePdfVisible("480px");
  const [minHeight, setMinHeight] = useState(Math.round(width * 1.294));

  useEffect(() => {
    if (!visible || width < 1) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let task: RenderTask | undefined;
    (async () => {
      const page = await pdf.getPage(pageNumber);
      if (cancelled) return;
      const base = page.getViewport({ scale: 1 });
      setMinHeight(Math.round(width * (base.height / base.width)));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: (width / base.width) * dpr });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
      canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
      task = page.render({ canvas, viewport });
      await task.promise;
    })().catch(() => {});
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pageNumber, pdf, visible, width]);

  return <article className="media-pdf-page" ref={node} style={{ minHeight }} aria-label={`Página ${pageNumber}`}>
    <canvas ref={canvasRef} />
  </article>;
}

export function PdfViewer({ source, filename, downloadHref, onClose }: { source: PdfSource; filename: string; downloadHref?: string; onClose: () => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState("");
  const [width, setWidth] = useState(0);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const href = downloadHref ?? objectUrl ?? (typeof source === "string" ? source : undefined);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    getPdfDocument(source).then((documentProxy) => {
      if (!cancelled) setPdf(documentProxy);
    }).catch(() => {
      if (!cancelled) setError("No pudimos abrir este PDF.");
    });
    return () => { cancelled = true; };
  }, [source]);

  useEffect(() => {
    if (typeof source === "string") return;
    const url = URL.createObjectURL(source);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [source]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const measure = () => setWidth(Math.max(1, Math.min(el.clientWidth - 32, 840)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [pdf]);

  return createPortal(<div className="media-lightbox media-pdf-overlay" role="presentation">
    <div className="media-pdf-bar">
      <button type="button" className="media-lightbox-close" aria-label="Cerrar documento" onClick={onClose}><X size={24} /></button>
      <div className="media-pdf-heading">
        <strong>{filename}</strong>
        {pdf && <span>{pdf.numPages === 1 ? "1 página" : `${pdf.numPages} páginas`}</span>}
      </div>
      {href && <a className="media-pdf-download" href={href} download={filename} aria-label={`Descargar ${filename}`}><Download size={18} /></a>}
    </div>
    <div className="media-pdf-scroller" ref={scroller} role="dialog" aria-modal="true" aria-label={filename}>
      {error && <p className="media-pdf-error">{error}</p>}
      {pdf && width > 0 && Array.from({ length: pdf.numPages }, (_, index) => (
        <PdfViewerPage key={index + 1} pdf={pdf} pageNumber={index + 1} width={width} />
      ))}
    </div>
  </div>, document.body);
}
