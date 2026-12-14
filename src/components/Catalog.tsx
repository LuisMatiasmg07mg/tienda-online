"use client";

import { useState } from "react";
import type { Product } from "@/lib/types";
import { ProductCard } from "./ProductCard";

const FILTERS = [
  { id: "todo", label: "Todo" },
  { id: "cafe", label: "Café en grano" },
  { id: "accesorios", label: "Accesorios" },
] as const;

export function Catalog({ products }: { products: Product[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("todo");
  const shown = products.filter((p) => filter === "todo" || p.category === filter);
  return (
    <>
      <div className="section-head">
        <div>
          <span className="eyebrow" id="cafe">Tienda</span>
          <h2 id="accesorios">Café y accesorios</h2>
        </div>
        <div className="chips" role="group" aria-label="Filtrar productos">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" className="chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</button>
          ))}
        </div>
      </div>
      <div className="grid">
        {shown.map((p, i) => <ProductCard key={p.slug} product={p} priority={i < 4} />)}
      </div>
    </>
  );
}
