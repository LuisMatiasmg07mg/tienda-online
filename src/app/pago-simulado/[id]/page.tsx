import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { clp } from "@/lib/format";
import { getOrder } from "@/lib/orders";
import { getSimulatedProvider } from "@/lib/payments";

export const metadata: Metadata = { title: "Pago simulado", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Imita la pantalla de un medio de pago externo. Solo existe en la demo, sin credenciales de Mercado Pago. */
export default async function SimulatedCheckout({ params }: { params: Promise<{ id: string }> }) {
  if (!getSimulatedProvider()) notFound();
  const order = await getOrder(await getDb(), (await params).id);
  if (!order) notFound();
  const payable = order.status === "pendiente";
  return (
    <main className="gateway">
      <div className="gateway-card">
        <div className="gateway-top"><strong>Pasarela de pago · demo</strong><span>Pedido N.º {order.number}</span></div>
        <div className="gateway-body">
          <p style={{ fontSize: "0.92rem", color: "#475569" }}>
            Esta pantalla reemplaza a Mercado Pago en la demo. <strong>No se cobra nada</strong>: elige el resultado para ver cómo responde la tienda.
          </p>
          <div><span style={{ color: "#64748b", fontSize: "0.9rem" }}>Total a pagar</span><p className="gateway-amount">{clp(order.total)}</p></div>
          <div className="fake-card" aria-hidden>
            <span>VISA</span>
            <span style={{ fontSize: "1.15rem" }}>4509 •••• •••• 3704</span>
            <span style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem" }}><span>{order.name.toUpperCase()}</span><span>11/30</span></span>
          </div>
          {payable ? (
            <form action="/api/pago-simulado" method="post" className="gateway-actions">
              <input type="hidden" name="orderId" value={order.id} />
              <button className="btn btn-gw btn-block" name="result" value="approved">Pagar {clp(order.total)}</button>
              <button className="btn btn-secondary btn-block" name="result" value="rejected">Simular pago rechazado</button>
            </form>
          ) : (
            <a className="btn btn-gw btn-block" href={`/pedido/${order.id}`}>Este pedido ya no está pendiente: ver pedido</a>
          )}
          <a href={`/pedido/${order.id}`} style={{ textAlign: "center", color: "#64748b", fontSize: "0.9rem" }}>Volver a la tienda sin pagar</a>
        </div>
      </div>
    </main>
  );
}
