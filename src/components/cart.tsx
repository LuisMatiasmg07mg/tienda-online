"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { STORE } from "@/lib/store";

export type CatalogItem = { slug: string; name: string; price: number; stock: number; image: string };
type Line = { slug: string; quantity: number };

type CartState = {
  lines: (Line & { product: CatalogItem })[];
  count: number;
  subtotal: number;
  open: boolean;
  setOpen(open: boolean): void;
  add(slug: string, quantity?: number): void;
  set(slug: string, quantity: number): void;
  remove(slug: string): void;
  clear(): void;
  maxFor(slug: string): number;
};

const CartContext = createContext<CartState | null>(null);
const KEY = "tienda-carrito-v1";

/**
 * El carrito vive en el navegador (localStorage). Solo guarda productos y cantidades:
 * los precios que se muestran vienen del catálogo, y el servidor los vuelve a calcular al crear el pedido.
 */
export function CartProvider({ catalog, children }: { catalog: CatalogItem[]; children: React.ReactNode }) {
  const bySlug = useMemo(() => new Map(catalog.map((p) => [p.slug, p])), [catalog]);
  const [raw, setRaw] = useState<Line[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try { setRaw(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch { /* carrito dañado: se parte vacío */ }
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) localStorage.setItem(KEY, JSON.stringify(raw)); }, [raw, loaded]);

  const maxFor = useCallback((slug: string) => Math.min(bySlug.get(slug)?.stock ?? 0, STORE.maxPerProduct), [bySlug]);

  // Se descartan productos que ya no existen y se ajustan cantidades al stock disponible.
  const lines = raw
    .filter((l) => bySlug.has(l.slug))
    .map((l) => ({ ...l, quantity: Math.min(l.quantity, maxFor(l.slug)), product: bySlug.get(l.slug)! }))
    .filter((l) => l.quantity > 0);

  const set = useCallback((slug: string, quantity: number) => {
    setRaw((prev) => {
      const q = Math.max(0, Math.min(quantity, maxFor(slug)));
      const rest = prev.filter((l) => l.slug !== slug);
      return q === 0 ? rest : prev.some((l) => l.slug === slug) ? prev.map((l) => (l.slug === slug ? { slug, quantity: q } : l)) : [...rest, { slug, quantity: q }];
    });
  }, [maxFor]);

  const value: CartState = {
    lines,
    count: lines.reduce((s, l) => s + l.quantity, 0),
    subtotal: lines.reduce((s, l) => s + l.quantity * l.product.price, 0),
    open, setOpen,
    add: (slug, quantity = 1) => { set(slug, (raw.find((l) => l.slug === slug)?.quantity ?? 0) + quantity); setOpen(true); },
    set,
    remove: (slug) => set(slug, 0),
    clear: () => setRaw([]),
    maxFor,
  };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart fuera de CartProvider");
  return ctx;
}
