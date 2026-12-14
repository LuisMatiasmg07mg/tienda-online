"use client";

import { Lock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { clp } from "@/lib/format";
import { DELIVERY, shippingCost, STORE, type DeliveryId } from "@/lib/store";
import { useCart } from "./cart";
import { FreeShipping } from "./CartDrawer";

type Errors = Record<string, string[] | undefined>;

export function CheckoutForm({ user, providerLabel }: { user: { name: string; email: string } | null; providerLabel: string }) {
  const cart = useCart();
  const router = useRouter();
  const [delivery, setDelivery] = useState<DeliveryId>("zona-1");
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const shipping = shippingCost(delivery, cart.subtotal);

  if (cart.lines.length === 0 && !sending) {
    return (
      <div className="panel empty">
        <p>Tu carrito está vacío.</p>
        <Link href="/#tienda" className="btn btn-primary">Ir a la tienda</Link>
      </div>
    );
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setSending(true);
    setMessage("");
    const res = await fetch("/api/orders", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: cart.lines.map((l) => ({ slug: l.slug, quantity: l.quantity })),
        name: f.get("name"), email: f.get("email"), phone: f.get("phone"), delivery, address: f.get("address") ?? "", notes: f.get("notes") ?? "",
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      cart.clear();
      window.location.assign(data.paymentUrl);
      return;
    }
    setSending(false);
    setErrors(data.fields ?? {});
    if (data.outOfStock) {
      setMessage(`Mientras comprabas se agotó parte del stock: ${data.outOfStock.map((i: { name: string; available: number }) => `${i.name} (quedan ${i.available})`).join(", ")}. Ajustamos tu carrito; revísalo y vuelve a intentar.`);
      router.refresh();
    } else setMessage(data.error ?? "No pudimos crear el pedido. Intenta de nuevo.");
  }

  const err = (k: string) => errors[k]?.[0];
  const input = (k: string) => ({ id: k, name: k, "aria-invalid": err(k) ? true : undefined, "aria-describedby": err(k) ? `${k}-err` : undefined });
  const Err = ({ k }: { k: string }) => (err(k) ? <p id={`${k}-err`} className="error">{err(k)}</p> : null);

  return (
    <form className="checkout" onSubmit={submit} noValidate onInput={(e) => {
      // El error de un campo desaparece apenas el cliente lo corrige.
      const name = (e.target as HTMLInputElement).name;
      if (!errors[name]) return;
      const next = { ...errors };
      delete next[name];
      setErrors(next);
      if (Object.keys(next).length === 0) setMessage("");
    }}>
      <div className="form">
        <section className="panel form" aria-labelledby="datos-h">
          <h2 id="datos-h">Tus datos</h2>
          {!user && <p className="hint" style={{ marginTop: -8 }}>¿Tienes cuenta? <Link href="/cuenta/ingresar?next=/checkout" className="link">Ingresa</Link> para ver tus pedidos después. También puedes comprar sin cuenta.</p>}
          <div className="form-grid">
            <div className="field span-2"><label htmlFor="name">Nombre y apellido</label><input {...input("name")} autoComplete="name" defaultValue={user?.name} required /><Err k="name" /></div>
            <div className="field"><label htmlFor="email">Email</label><input {...input("email")} type="email" autoComplete="email" defaultValue={user?.email} required /><p className="hint">Para contactarte por tu pedido.</p><Err k="email" /></div>
            <div className="field"><label htmlFor="phone">Celular</label><input {...input("phone")} type="tel" autoComplete="tel" placeholder="+56 9 1234 5678" required /><Err k="phone" /></div>
          </div>
        </section>

        <section className="panel form" aria-labelledby="entrega-h">
          <h2 id="entrega-h">Entrega</h2>
          <fieldset>
            <legend className="sr-only">Cómo recibir tu pedido</legend>
            <div className="options">
              {DELIVERY.map((d) => (
                <label key={d.id} className="option">
                  <input type="radio" name="delivery" value={d.id} checked={delivery === d.id} onChange={() => setDelivery(d.id)} />
                  <span>{d.label}{"comunas" in d && <small>{d.comunas}</small>}</span>
                  <span className="num">{shippingCost(d.id, cart.subtotal) === 0 ? "Gratis" : clp(d.price)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {delivery !== "retiro" ? (
            <div className="field"><label htmlFor="address">Dirección y comuna</label><input {...input("address")} autoComplete="street-address" placeholder="Av. Grecia 1234, depto 56, Ñuñoa" /><Err k="address" /></div>
          ) : (
            <p className="hint">Retira en {STORE.address}, de martes a sábado de 10:00 a 19:00. Te escribimos cuando esté listo.</p>
          )}
          <div className="field"><label htmlFor="notes">Notas <span className="muted">(opcional)</span></label><textarea {...input("notes")} maxLength={300} placeholder="Ej: molerlo para prensa francesa" /><Err k="notes" /></div>
        </section>
      </div>

      <aside className="summary">
        <section className="panel" aria-labelledby="resumen-h">
          <h2 id="resumen-h">Resumen</h2>
          <ul className="summary-items">
            {cart.lines.map((l) => (
              <li key={l.slug}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={l.product.image} alt="" width={52} height={64} />
                <span>{l.product.name}<br /><span className="qty-dot">{l.quantity} × {clp(l.product.price)}</span></span>
                <span className="num">{clp(l.quantity * l.product.price)}</span>
              </li>
            ))}
          </ul>
          <div className="totals" style={{ marginTop: 18 }}>
            <div><span>Subtotal</span><span>{clp(cart.subtotal)}</span></div>
            <div><span>Despacho</span><span>{shipping === 0 ? "Gratis" : clp(shipping)}</span></div>
            <div className="grand"><span>Total</span><span>{clp(cart.subtotal + shipping)}</span></div>
          </div>
        </section>
        {delivery !== "retiro" && <FreeShipping subtotal={cart.subtotal} />}
        {message && <p className="alert alert-error" role="alert">{message}</p>}
        <button className="btn btn-accent btn-block" disabled={sending}>{sending ? "Creando tu pedido…" : `Pagar ${clp(cart.subtotal + shipping)}`}</button>
        <p className="secure"><Lock size={14} aria-hidden /> {providerLabel}</p>
      </aside>
    </form>
  );
}
