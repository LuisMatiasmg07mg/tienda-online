import { MercadoPagoProvider } from "./mercadopago";
import { SimulatedProvider } from "./simulated";
import type { PaymentProvider } from "./types";

export const simulatedSecret = () => process.env.SESSION_SECRET?.trim() || "demo-secreto-solo-para-pruebas";

/** Con credenciales de Mercado Pago se cobra de verdad (o en modo prueba); sin ellas, la demo usa el pago simulado. */
export function getPaymentProvider(): PaymentProvider {
  const token = process.env.MP_ACCESS_TOKEN?.trim();
  if (token) return new MercadoPagoProvider({ accessToken: token, webhookSecret: process.env.MP_WEBHOOK_SECRET?.trim() ?? "" });
  return new SimulatedProvider(simulatedSecret());
}

export function getSimulatedProvider() {
  const p = getPaymentProvider();
  return p instanceof SimulatedProvider ? p : null;
}
