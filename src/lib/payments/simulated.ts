import type { Order, PaymentInfo, PaymentStatus } from "../types";
import { hmacHex, safeEqualHex } from "./hmac";
import { InvalidSignatureError, PaymentProviderError, type PaymentProvider } from "./types";

/**
 * Medio de pago de práctica para la demo, sin credenciales.
 * Sigue el mismo flujo que el real: el cliente "paga" en otra pantalla, y el servidor verifica
 * el pago antes de marcar el pedido. El id del pago lleva una firma HMAC, así que no se puede inventar.
 */
export class SimulatedProvider implements PaymentProvider {
  readonly name = "simulado" as const;

  constructor(private secret: string) {}

  async createCheckout(order: Order) {
    return { url: `/pago-simulado/${order.id}` };
  }

  /** Lo usa la pantalla de pago simulado para emitir un pago firmado. */
  issuePayment(orderId: string, status: Extract<PaymentStatus, "approved" | "rejected">, amount: number) {
    const body = `sim.${orderId}.${status}.${amount}.${Date.now().toString(36)}`;
    return `${body}.${hmacHex(this.secret, body).slice(0, 32)}`;
  }

  async parseWebhook(req: Request) {
    const paymentId = new URL(req.url).searchParams.get("payment_id");
    if (!paymentId) throw new InvalidSignatureError();
    await this.getPayment(paymentId);
    return { paymentId };
  }

  async getPayment(paymentId: string): Promise<PaymentInfo> {
    const parts = paymentId.split(".");
    if (parts.length !== 6 || parts[0] !== "sim") throw new PaymentProviderError("Id de pago no válido");
    const [, orderId, status, amount] = parts;
    const body = parts.slice(0, 5).join(".");
    if (!safeEqualHex(hmacHex(this.secret, body).slice(0, 32), parts[5])) throw new InvalidSignatureError();
    return { id: paymentId, orderId, status: status as PaymentStatus, amount: Number(amount) };
  }
}
