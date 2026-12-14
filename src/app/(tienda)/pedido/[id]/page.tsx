import { CircleCheck, Clock, CreditCard } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/AutoRefresh";
import { StatusBadge } from "@/components/StatusBadge";
import { getDb } from "@/lib/db";
import { clp, dateTime } from "@/lib/format";
import { deliveryLabel, timeline } from "@/lib/order-labels";
import { applyPayment, expireStaleOrders, getOrder } from "@/lib/orders";
import { getPaymentProvider } from "@/lib/payments";
import { STORE } from "@/lib/store";

export const metadata: Metadata = { title: "Tu pedido", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> };

export default async function OrderPage({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const db = await getDb();
  await expireStaleOrders(db);
  let order = await getOrder(db, id);
  if (!order) notFound();

  // Al volver de Mercado Pago llega el id del pago en la URL. No se cree tal cual: se consulta a la API,
  // y solo se aplica si ese pago es de este pedido. Así no hay que esperar al webhook para ver el resultado.
  const returnedPayment = query.payment_id ?? query.collection_id;
  if (returnedPayment && order.status === "pendiente" && order.provider === "mercadopago") {
    const provider = getPaymentProvider();
    try {
      const payment = await provider.getPayment(returnedPayment);
      if (payment.orderId === order.id) order = (await applyPayment(db, payment)).order;
    } catch { /* si la consulta falla, el webhook lo resolverá */ }
  }

  const steps = timeline(order);
  const waiting = order.status === "pendiente" && (returnedPayment || query.status === "in_process");
  const minutesLeft = Math.max(0, Math.ceil((order.createdAt.getTime() + STORE.reservationMinutes * 60_000 - Date.now()) / 60_000));

  return (
    <div className="narrow" style={{ paddingBottom: 72 }}>
      <div style={{ padding: "32px 0 24px", display: "grid", gap: 10 }}>
        <span className="eyebrow">Pedido N.º {order.number}</span>
        <h1 style={{ fontSize: "clamp(2rem, 4vw, 2.8rem)" }}>
          {order.status === "pendiente" ? "Falta el pago" : order.status === "expirado" ? "El pedido expiró" : order.status === "cancelado" ? "Pedido cancelado" : `¡Gracias, ${order.name.split(" ")[0]}!`}
        </h1>
        <p className="muted">Hecho el {dateTime(order.createdAt)} · <StatusBadge status={order.status} /></p>
      </div>

      <div className="form">
        {order.status === "pendiente" && (
          <div className="panel form">
            {order.paymentStatus === "rejected" && <p className="alert alert-error" role="alert">El pago fue rechazado. Puedes intentarlo otra vez con otra tarjeta.</p>}
            {order.paymentStatus === "monto_distinto" && <p className="alert alert-warn">Recibimos un pago que no coincide con el total. Te contactaremos para resolverlo.</p>}
            {waiting && !order.paymentStatus && <p className="alert alert-info" role="status"><Clock size={16} aria-hidden style={{ verticalAlign: "-3px" }} /> Estamos esperando la confirmación del pago. Esta página se actualiza sola.</p>}
            <p>Reservamos tus productos por {minutesLeft} {minutesLeft === 1 ? "minuto" : "minutos"} más. Si no se completa el pago, el pedido se cancela solo y no se cobra nada.</p>
            {order.checkoutUrl && <a href={order.checkoutUrl} className="btn btn-accent"><CreditCard size={18} aria-hidden /> Pagar {clp(order.total)}</a>}
            {waiting && <AutoRefresh />}
          </div>
        )}
        {order.status === "expirado" && <p className="alert alert-warn">No recibimos el pago a tiempo, así que liberamos los productos. No se cobró nada. <Link href="/" className="link">Volver a la tienda</Link></p>}
        {["pagado", "preparando", "enviado", "entregado"].includes(order.status) && (
          <div className="panel form">
            {query.pago === "approved" || returnedPayment ? <p className="alert alert-ok" role="status"><CircleCheck size={16} aria-hidden style={{ verticalAlign: "-3px" }} /> Pago aprobado. Guarda esta página: aquí puedes seguir el estado de tu pedido.</p> : null}
            <ol className="timeline" aria-label="Estado del pedido">
              {steps.map((s) => <li key={s.label} data-done={s.done}>{s.label}{s.done && <span className="sr-only"> (listo)</span>}</li>)}
            </ol>
          </div>
        )}

        <section className="panel" aria-labelledby="detalle-h">
          <h2 id="detalle-h">Detalle</h2>
          <ul className="summary-items">
            {order.items.map((i) => (
              <li key={i.productSlug} style={{ gridTemplateColumns: "1fr auto" }}>
                <span>{i.name}<br /><span className="qty-dot">{i.quantity} × {clp(i.unitPrice)}</span></span>
                <span className="num">{clp(i.quantity * i.unitPrice)}</span>
              </li>
            ))}
          </ul>
          <div className="totals" style={{ marginTop: 18 }}>
            <div><span>Subtotal</span><span>{clp(order.subtotal)}</span></div>
            <div><span>Despacho</span><span>{order.shipping === 0 ? "Gratis" : clp(order.shipping)}</span></div>
            <div className="grand"><span>Total</span><span>{clp(order.total)}</span></div>
          </div>
        </section>

        <section className="panel" aria-labelledby="entrega-h">
          <h2 id="entrega-h">Entrega</h2>
          <p>{deliveryLabel(order)}</p>
          <p className="muted">{order.delivery === "retiro" ? STORE.address : order.address}</p>
          <p className="muted">{order.name} · {order.phone}</p>
        </section>
      </div>
    </div>
  );
}
