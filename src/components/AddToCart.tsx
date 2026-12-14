"use client";

import { useState } from "react";
import { useCart } from "./cart";
import { Stepper } from "./Stepper";

export function AddToCart({ slug, name }: { slug: string; name: string }) {
  const cart = useCart();
  const inCart = cart.lines.find((l) => l.slug === slug)?.quantity ?? 0;
  const left = cart.maxFor(slug) - inCart;
  const [qty, setQty] = useState(1);
  if (cart.maxFor(slug) === 0) return <button className="btn btn-primary" disabled>Agotado</button>;
  return (
    <div className="buy-row">
      <Stepper value={Math.min(qty, Math.max(1, left))} max={Math.max(1, left)} label={`Cantidad de ${name}`} onChange={setQty} />
      <button type="button" className="btn btn-accent" disabled={left <= 0} onClick={() => { cart.add(slug, Math.min(qty, left)); setQty(1); }}>
        {left <= 0 ? "Ya tienes todo el stock en el carrito" : "Agregar al carrito"}
      </button>
    </div>
  );
}
