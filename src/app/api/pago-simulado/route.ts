import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { applyPayment, getOrder } from "@/lib/orders";
import { getSimulatedProvider } from "@/lib/payments";

/**
 * La pantalla de pago simulado envía aquí el resultado. Se emite un pago firmado y se procesa
 * por el mismo camino que un pago real: se verifica la firma, se consulta y se aplica.
 */
export async function POST(req: Request) {
  const sim = getSimulatedProvider();
  if (!sim) return NextResponse.json({ error: "El pago simulado solo está disponible en la demo" }, { status: 404 });
  const form = await req.formData();
  const orderId = String(form.get("orderId") ?? "");
  const result = form.get("result") === "approved" ? "approved" : "rejected";
  const db = await getDb();
  const order = await getOrder(db, orderId);
  if (!order) return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });

  const paymentId = sim.issuePayment(order.id, result, order.total);
  await applyPayment(db, await sim.getPayment(paymentId));
  return NextResponse.redirect(new URL(`/pedido/${order.id}?pago=${result}`, req.url), 303);
}
