"use client";

import { ShoppingBag, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { clp } from "@/lib/format";
import { STORE } from "@/lib/store";
import { useCart } from "./cart";
import { Stepper } from "./Stepper";

export function FreeShipping({ subtotal }: { subtotal: number }) {
  const missing = STORE.freeShippingFrom - subtotal;
  return (
    <div className="free-ship">
      <span>{missing > 0 ? <>Te faltan <strong>{clp(missing)}</strong> para el despacho gratis.</> : <strong>Tu pedido tiene despacho gratis en Santiago.</strong>}</span>
      <div className="bar" aria-hidden><span style={{ width: `${Math.min(100, (subtotal / STORE.freeShippingFrom) * 100)}%` }} /></div>
    </div>
  );
}

export function CartDrawer() {
  const cart = useCart();
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    if (!cart.open) return;
    opener.current = document.activeElement;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") cart.setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      (opener.current as HTMLElement | null)?.focus?.();
    };
  }, [cart.open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div className="drawer-backdrop" data-open={cart.open} hidden={!cart.open} onClick={() => cart.setOpen(false)} />
      <div ref={panel} className="drawer" data-open={cart.open} role="dialog" aria-modal="true" aria-labelledby="cart-title" tabIndex={-1}
           inert={!cart.open} aria-hidden={!cart.open}>
        <div className="drawer-head">
          <h2 id="cart-title">Tu carrito</h2>
          <button type="button" className="icon-btn" onClick={() => cart.setOpen(false)} aria-label="Cerrar carrito"><X size={20} aria-hidden /></button>
        </div>
        {cart.lines.length === 0 ? (
          <div className="drawer-body">
            <div className="empty">
              <ShoppingBag size={32} aria-hidden />
              <p>Tu carrito está vacío.</p>
              <button type="button" className="btn btn-secondary" onClick={() => cart.setOpen(false)}>Seguir mirando</button>
            </div>
          </div>
        ) : (
          <>
            <div className="drawer-body">
              {cart.lines.map((l) => (
                <div className="line" key={l.slug}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={l.product.image} alt="" width={72} height={88} />
                  <div>
                    <div className="line-top"><span>{l.product.name}</span><span className="num">{clp(l.product.price * l.quantity)}</span></div>
                    <div className="line-bottom">
                      <Stepper small value={l.quantity} max={cart.maxFor(l.slug)} label={`Cantidad de ${l.product.name}`} onChange={(v) => cart.set(l.slug, v)} />
                      <button type="button" className="text-btn" onClick={() => cart.remove(l.slug)}>
                        <Trash2 size={14} aria-hidden style={{ verticalAlign: "-2px" }} /> Quitar
                      </button>
                    </div>
                    {l.quantity >= cart.maxFor(l.slug) && <p className="hint" style={{ marginTop: 6 }}>Es todo el stock disponible.</p>}
                  </div>
                </div>
              ))}
            </div>
            <div className="drawer-foot">
              <FreeShipping subtotal={cart.subtotal} />
              <div className="totals"><div className="grand"><span>Subtotal</span><span>{clp(cart.subtotal)}</span></div></div>
              <Link href="/checkout" className="btn btn-accent btn-block" onClick={() => cart.setOpen(false)}>Ir a pagar</Link>
            </div>
          </>
        )}
      </div>
    </>
  );
}
