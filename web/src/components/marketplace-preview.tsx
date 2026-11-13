"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button, Card, Modal, Typography, useOverlayState } from "@heroui/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, ImagePlus, MapPin, Plus } from "lucide-react";
import type { MarketplaceItemRow } from "@/lib/db";

const samples = [
  { id: "books", title: "Libros para cálculo", price: 320, campus: "Tijuana", category: "Libros y apuntes", photos: ["/assets/feed/books.jpg", "/assets/marketplace/books-2.jpg", "/assets/marketplace/books-3.jpg"] },
  { id: "laptop", title: "Laptop para clases", price: 6500, campus: "Mexicali", category: "Tecnología", photos: ["/assets/marketplace/laptop-1.jpg", "/assets/marketplace/laptop-2.jpg", "/assets/marketplace/laptop-3.jpg"] },
  { id: "headphones", title: "Audífonos de diadema", price: 480, campus: "Ensenada", category: "Tecnología", photos: ["/assets/marketplace/headphones-1.jpg", "/assets/marketplace/headphones-2.jpg", "/assets/marketplace/headphones-3.jpg"] },
  { id: "notes", title: "Material de estudio", price: 150, campus: "Tijuana", category: "Libros y apuntes", photos: ["/assets/marketplace/notes-1.jpg", "/assets/marketplace/notes-2.jpg", "/assets/marketplace/notes-3.jpg"] },
] as const;
const campuses = ["Tijuana", "Mexicali", "Ensenada"] as const;
const categories = ["Libros y apuntes", "Tecnología", "Ropa", "Otros"] as const;

export function MarketplacePreview({ initialItems, userId, userCampus }: { initialItems: MarketplaceItemRow[]; userId: string; userCampus: string | null }) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [view, setView] = useState<"all" | "mine">("all");
  const [photos, setPhotos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const composer = useOverlayState();
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const urls = photos.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach(URL.revokeObjectURL);
  }, [photos]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/marketplace", { signal: controller.signal }).then((response) => response.ok ? response.json() : null)
      .then((result) => { if (result?.items) setItems(result.items); }).catch(() => {});
    return () => controller.abort();
  }, []);

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    form.delete("photos");
    photos.forEach((photo) => form.append("photos", photo));
    setBusy(true);
    try {
      const response = await fetch("/api/marketplace", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "No pudimos publicar el artículo.");
      setItems((current) => [result.item, ...current]);
      formElement.reset();
      setPhotos([]);
      setView("all");
      composer.close();
      router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos publicar el artículo."); }
    finally { setBusy(false); }
  }

  const visible = view === "mine" ? items.filter((item) => item.user_id === userId) : items;
  const gallery = visible.length ? visible.map((item) => ({ ...item, demo: false, photos: Array.from({ length: item.photo_count }, (_, index) => `/api/marketplace/${item.id}/photos/${index}`) })) : view === "all" && items.length === 0 ? samples.map((item) => ({ ...item, description: "", whatsapp: "", user_id: "", seller: "", demo: true })) : [];

  return <section className="marketplace-preview" aria-label="Marketplace UABC">
    <div className="marketplace-preview-heading">
      <Typography type="h2">Artículos recientes</Typography>
      <Button variant="primary" data-cuelume-open="" onPress={() => { setError(""); composer.open(); }}><Plus size={16} aria-hidden="true" />Publicar artículo</Button>
    </div>
    <div className="marketplace-view-tabs" role="tablist" aria-label="Publicaciones de Marketplace">
      <button type="button" role="tab" aria-selected={view === "all"} onClick={() => setView("all")}>Explorar{view === "all" && <motion.span layoutId="marketplace-tab-active" className="marketplace-tab-active" transition={{ duration: reducedMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }} />}</button>
      <button type="button" role="tab" aria-selected={view === "mine"} onClick={() => setView("mine")}>Mis publicaciones{view === "mine" && <motion.span layoutId="marketplace-tab-active" className="marketplace-tab-active" transition={{ duration: reducedMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }} />}</button>
    </div>
    <AnimatePresence mode="wait"><motion.div key={view} initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reducedMotion ? 0 : -8 }} transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}>{gallery.length ? <div className="marketplace-products">
      {gallery.map((product) => <Card className="marketplace-product" key={product.id}>
        <div className="marketplace-collage" data-count={product.photos.length} aria-label={`Fotos de ${product.title}`}>
          {product.photos.map((photo, index) => <div className="marketplace-collage-photo" key={photo}><Image src={photo} alt={`${product.title}, foto ${index + 1}`} width={640} height={420} sizes="(max-width: 700px) 90vw, 44vw" unoptimized={photo.startsWith("/api/")} /></div>)}
        </div>
        <div className="marketplace-product-details"><div><Typography type="h3">{product.title}</Typography><span>{product.demo ? product.category : `${product.category} · ${product.seller}`}</span></div><strong>{new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(product.price)}</strong></div>
        {product.description && <p className="marketplace-product-description">{product.description}</p>}
        <div className="marketplace-product-bottom"><span><MapPin size={14} strokeWidth={1.8} aria-hidden="true" /> Campus {product.campus}</span>
          {product.demo ? <span className="marketplace-sample-label">Muestra</span> : <a href={`https://wa.me/${product.whatsapp}?text=${encodeURIComponent(`Hola, vi tu publicación de ${product.title} en UABC.app. ¿Sigue disponible?`)}`} target="_blank" rel="noopener noreferrer" className="marketplace-contact" data-cuelume-navigate="">Contactar <ArrowUpRight size={15} aria-hidden="true" /></a>}
        </div>
      </Card>)}
    </div> : <Card className="marketplace-empty"><Typography type="h3">Todavía no tienes publicaciones</Typography><Typography type="body-sm" color="muted">Publica un artículo para que otros estudiantes puedan encontrarlo.</Typography><Button variant="outline" onPress={() => composer.open()}>Publicar artículo</Button></Card>}</motion.div></AnimatePresence>
    <Modal state={composer}><Modal.Backdrop><Modal.Container size="lg" scroll="inside"><Modal.Dialog>
      <Modal.CloseTrigger data-cuelume-close="" /><Modal.Header><Modal.Heading>Publicar un artículo</Modal.Heading></Modal.Header>
      <Modal.Body><form id="marketplace-form" className="marketplace-form" onSubmit={(event) => void publish(event)}>
        <div className="marketplace-form-intro"><Typography type="body-sm" color="muted">Agrega los datos que ayudarán a encontrar tu artículo.</Typography></div>
        <label>¿Qué vendes?<input name="title" required minLength={4} maxLength={80} placeholder="Por ejemplo, libros de cálculo" /></label>
        <div className="marketplace-form-row"><label><span>Precio <small>MXN</small></span><input name="price" type="number" min="0" max="1000000" step="1" required placeholder="0" /></label><label>Categoría<select name="category" defaultValue="" required><option value="" disabled>Selecciona una categoría</option>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label></div>
        <label>Descripción<textarea name="description" required minLength={10} maxLength={1000} rows={3} placeholder="Estado del artículo, detalles y entrega" /></label>
        <div className="marketplace-form-row"><label>Campus<select name="campus" defaultValue={userCampus ?? ""} required><option value="" disabled>Selecciona tu campus</option>{campuses.map((campus) => <option key={campus} value={campus}>{campus}</option>)}</select></label><label>WhatsApp<input name="whatsapp" type="tel" required inputMode="tel" pattern="[0-9+() -]{10,20}" placeholder="Número de 10 dígitos" /></label></div>
        <div className="marketplace-photo-field"><span>Fotos <small>1 a 3 imágenes</small></span><label className="marketplace-upload-dropzone"><input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple required onChange={(event) => { const files = Array.from(event.target.files ?? []); setPhotos(files); setError(files.length > 3 ? "Elige como máximo tres fotos." : ""); }} /><ImagePlus size={22} strokeWidth={1.6} aria-hidden="true" /><strong>{photos.length ? `${photos.length} ${photos.length === 1 ? "foto seleccionada" : "fotos seleccionadas"}` : "Seleccionar fotos"}</strong><small>JPG, PNG o WebP · Hasta 2 MB cada una</small></label></div>
        {previews.length > 0 && <div className="marketplace-upload-preview">{previews.map((url, index) => <img key={url} src={url} alt={`Foto ${index + 1} seleccionada`} />)}</div>}
        <Typography type="body-xs" color="muted">Tu WhatsApp será visible para que puedan contactarte.</Typography>
        {error && <p className="marketplace-form-error" role="alert">{error}</p>}
      </form></Modal.Body>
      <Modal.Footer><Button variant="outline" data-cuelume-close="" onPress={() => composer.close()}>Cancelar</Button><Button variant="primary" form="marketplace-form" type="submit" isDisabled={busy || photos.length < 1 || photos.length > 3}>{busy ? "Publicando…" : "Publicar"}</Button></Modal.Footer>
    </Modal.Dialog></Modal.Container></Modal.Backdrop></Modal>
  </section>;
}
