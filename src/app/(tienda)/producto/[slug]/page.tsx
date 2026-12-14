import { CircleAlert, Truck } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/AddToCart";
import { stockLabel } from "@/lib/stock-label";
import { getProduct } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { clp } from "@/lib/format";
import { STORE } from "@/lib/store";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct(await getDb(), (await params).slug);
  return p ? { title: p.name, description: p.summary } : { title: "Producto no encontrado" };
}

export default async function ProductPage({ params }: Props) {
  const product = await getProduct(await getDb(), (await params).slug);
  if (!product) notFound();
  const label = stockLabel(product.stock);
  return (
    <div className="wrap">
      <nav className="crumbs" aria-label="Ruta"><Link href="/">Tienda</Link><span aria-hidden>/</span><span>{product.category === "cafe" ? "Café" : "Accesorios"}</span></nav>
      <div className="product">
        <div className="product-img">
          <Image src={product.image} alt="" width={720} height={900} priority sizes="(max-width: 860px) 100vw, 50vw" />
        </div>
        <div className="product-info">
          <div>
            <span className="eyebrow">{product.category === "cafe" ? "Café de especialidad" : "Accesorios"}</span>
            <h1 style={{ marginTop: 10 }}>{product.name}</h1>
          </div>
          <p className="product-price">{clp(product.price)}</p>
          <p style={{ fontSize: "1.1rem" }}>{product.summary}</p>
          <p className="muted">{product.description}</p>
          <dl className="specs">
            {product.details.map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          {label && <p className="stock-note" data-tone={label.tone}><CircleAlert size={16} aria-hidden /> {label.text}</p>}
          <AddToCart slug={product.slug} name={product.name} />
          <p className="stock-note muted"><Truck size={16} aria-hidden /> Despacho gratis en Santiago desde {clp(STORE.freeShippingFrom)}.</p>
        </div>
      </div>
    </div>
  );
}
