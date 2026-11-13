"use client";

import Image from "next/image";
import { Card, Typography } from "@heroui/react";
import { MapPin } from "lucide-react";

const products = [
  { id: "books", title: "Libros para cálculo", price: "$320", campus: "Tijuana", category: "Libros y apuntes", photos: ["/assets/feed/books.jpg", "/assets/marketplace/books-2.jpg", "/assets/marketplace/books-3.jpg"] },
  { id: "laptop", title: "Laptop para clases", price: "$6,500", campus: "Mexicali", category: "Tecnología", photos: ["/assets/marketplace/laptop-1.jpg", "/assets/marketplace/laptop-2.jpg", "/assets/marketplace/laptop-3.jpg"] },
  { id: "headphones", title: "Audífonos de diadema", price: "$480", campus: "Ensenada", category: "Tecnología", photos: ["/assets/marketplace/headphones-1.jpg", "/assets/marketplace/headphones-2.jpg", "/assets/marketplace/headphones-3.jpg"] },
  { id: "notes", title: "Material de estudio", price: "$150", campus: "Tijuana", category: "Libros y apuntes", photos: ["/assets/marketplace/notes-1.jpg", "/assets/marketplace/notes-2.jpg", "/assets/marketplace/notes-3.jpg"] },
] as const;

export function MarketplacePreview() {
  return <section className="marketplace-preview" aria-label="Artículos de muestra de Marketplace">
    <div className="marketplace-preview-heading"><Typography type="h2">Artículos recientes</Typography><span>Vista de muestra</span></div>
    <div className="marketplace-products">
      {products.map((product) => <Card className="marketplace-product" key={product.id}>
        <div className="marketplace-collage" aria-label={`Fotos de ${product.title}`}>
          {product.photos.map((photo, index) => <div className="marketplace-collage-photo" key={photo}>
            <Image src={photo} alt={`${product.title}, foto ${index + 1}`} width={640} height={420} sizes="(max-width: 700px) 90vw, 44vw" />
          </div>)}
        </div>
        <div className="marketplace-product-details">
          <div><Typography type="h3">{product.title}</Typography><span>{product.category}</span></div>
          <strong>{product.price} MXN</strong>
        </div>
        <div className="marketplace-product-campus"><MapPin size={14} strokeWidth={1.8} aria-hidden="true" /> Campus {product.campus}</div>
      </Card>)}
    </div>
  </section>;
}
