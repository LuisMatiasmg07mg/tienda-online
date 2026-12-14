"use client";
import { stockLabel } from "@/lib/stock-label";

import Image from "next/image";
import Link from "next/link";
import { clp } from "@/lib/format";
import type { Product } from "@/lib/types";
import { useCart } from "./cart";

export function ProductCard({ product, priority }: { product: Product; priority?: boolean }) {
  const cart = useCart();
  const label = stockLabel(product.stock);
  const inCart = cart.lines.find((l) => l.slug === product.slug)?.quantity ?? 0;
  const full = inCart >= cart.maxFor(product.slug);
  return (
    <article className="card" data-out={product.stock === 0}>
      <div className="card-img">
        <Image src={product.image} alt="" fill sizes="(max-width: 760px) 50vw, (max-width: 1080px) 33vw, 25vw" priority={priority} />
        {label && <span className="card-badge" data-tone={label.tone}>{label.text}</span>}
      </div>
      <div className="card-body">
        <Link href={`/producto/${product.slug}`} className="card-title">{product.name}</Link>
        <p className="card-summary">{product.summary}</p>
      </div>
      <div className="card-foot">
        <span className="price">{clp(product.price)}</span>
        <button type="button" className="btn btn-secondary btn-small" disabled={product.stock === 0 || full}
                onClick={() => cart.add(product.slug)} aria-label={`Agregar ${product.name} al carrito`}>
          {product.stock === 0 ? "Agotado" : full ? "En el carrito" : "Agregar"}
        </button>
      </div>
    </article>
  );
}
