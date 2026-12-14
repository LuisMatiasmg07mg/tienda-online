import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { applyPayment, InvalidCartError } from "@/lib/orders";
import { getPaymentProvider } from "@/lib/payments";
import { InvalidSignatureError, PaymentProviderError } from "@/lib/payments/types";

/**
 * Notificaciones de Mercado Pago.
 * 1. Se valida la firma. 2. Se consulta el pago a la API (el aviso no se cree tal cual).
 * 3. Se aplica de forma idempotente. Responder 200 rápido evita reintentos innecesarios;
 * un 5xx hace que Mercado Pago vuelva a intentar más tarde.
 */
export async function POST(req: Request) {
  const provider = getPaymentProvider();
  if (provider.name !== "mercadopago") return NextResponse.json({ error: "Mercado Pago no está configurado" }, { status: 404 });
  const raw = await req.text();
  try {
    const event = await provider.parseWebhook(req, raw);
    if (!event) return NextResponse.json({ ok: true, ignored: true });
    const payment = await provider.getPayment(event.paymentId);
    const result = await applyPayment(await getDb(), payment);
    return NextResponse.json({ ok: true, status: result.order.status, duplicate: result.duplicate });
  } catch (err) {
    if (err instanceof InvalidSignatureError) return NextResponse.json({ error: err.message }, { status: 401 });
    // Un pago de otro sistema o sin referencia: se registra como recibido para que no se reintente.
    if (err instanceof InvalidCartError) return NextResponse.json({ ok: true, ignored: true });
    if (err instanceof PaymentProviderError) return NextResponse.json({ error: err.message }, { status: 502 });
    throw err;
  }
}
