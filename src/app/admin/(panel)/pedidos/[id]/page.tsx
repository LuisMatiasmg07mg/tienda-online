import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusButtons } from "@/components/AdminActions";
import { StatusBadge } from "@/components/StatusBadge";
import { getDb } from "@/lib/db";
import { clp, dateTime } from "@/lib/format";
import { deliveryLabel } from "@/lib/order-labels";
import { getOrder, NEXT_STATUS } from "@/lib/orders";

export const metadata = { title: "Pedido" };

export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  const order = await getOrder(await getDb(), (await params).id);
  if (!order) notFound();
  return (
    <div className="form" style={{ maxWidth: 820 }}>
      <Link href="/admin" className="link" style={{ display: "inline-flex", alignItems: "center", gap: 4, textDecoration: "none" }}><ChevronLeft size={16} aria-hidden /> Pedidos</Link>
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <h1 style={{ fontSize: "2rem" }}>Pedido N.º {order.number}</h1><StatusBadge status={order.status} />
      </div>
      {order.adminNote && <p className="alert alert-warn" role="alert">{order.adminNote}</p>}
      <section className="panel form"><h2 style={{ marginBottom: 0 }}>Acciones</h2><StatusButtons orderId={order.id} next={NEXT_STATUS[order.status] ?? []} /></section>
      <section className="panel">
        <h2>Productos</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>Producto</th><th className="num">Cantidad</th><th className="num">Precio</th><th className="num">Total</th></tr></thead>
          <tbody>
            {order.items.map((i) => <tr key={i.productSlug}><td>{i.name}</td><td className="num">{i.quantity}</td><td className="num">{clp(i.unitPrice)}</td><td className="num">{clp(i.unitPrice * i.quantity)}</td></tr>)}
            <tr><td colSpan={3}>Despacho</td><td className="num">{clp(order.shipping)}</td></tr>
            <tr><td colSpan={3}><strong>Total</strong></td><td className="num"><strong>{clp(order.total)}</strong></td></tr>
          </tbody>
        </table></div>
      </section>
      <section className="panel" style={{ display: "grid", gap: 6 }}>
        <h2>Cliente y entrega</h2>
        <p>{order.name} · <a className="link" href={`mailto:${order.email}`}>{order.email}</a> · <a className="link" href={`tel:${order.phone.replace(/\s/g, "")}`}>{order.phone}</a></p>
        <p>{deliveryLabel(order)}{order.address && ` · ${order.address}`}</p>
        {order.notes && <p className="muted">Nota del cliente: {order.notes}</p>}
        <p className="muted small">{order.userId ? "Compró con su cuenta." : "Compró sin cuenta."}</p>
      </section>
      <section className="panel" style={{ display: "grid", gap: 6 }}>
        <h2>Pago</h2>
        <p>Medio: {order.provider === "mercadopago" ? "Mercado Pago" : "Simulado (demo)"}</p>
        <p>Creado: {dateTime(order.createdAt)}{order.paidAt && ` · Pagado: ${dateTime(order.paidAt)}`}</p>
        {order.paymentId && <p className="muted small" style={{ wordBreak: "break-all" }}>Id del pago: {order.paymentId} ({order.paymentStatus})</p>}
      </section>
    </div>
  );
}
