import { STORE } from "../store";
import type { Order, PaymentInfo, PaymentStatus } from "../types";
import { hmacHex, safeEqualHex } from "./hmac";
import { InvalidSignatureError, PaymentProviderError, type PaymentProvider } from "./types";

const API = "https://api.mercadopago.com";

type Config = { accessToken: string; webhookSecret: string; fetch?: typeof fetch };

/**
 * Checkout Pro de Mercado Pago.
 * Flujo: se crea una "preferencia" con los productos del pedido, el cliente paga en Mercado Pago,
 * y Mercado Pago avisa al webhook. El webhook no confía en el aviso: consulta el pago a la API.
 */
export class MercadoPagoProvider implements PaymentProvider {
  readonly name = "mercadopago" as const;
  private fetch: typeof fetch;

  constructor(private config: Config) {
    this.fetch = config.fetch ?? fetch;
  }

  private async api<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await this.fetch(`${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${this.config.accessToken}`, "Content-Type": "application/json", ...init.headers },
      cache: "no-store",
    });
    if (!res.ok) throw new PaymentProviderError(`Mercado Pago respondió ${res.status} en ${path}`);
    return res.json() as Promise<T>;
  }

  async createCheckout(order: Order, baseUrl: string) {
    const orderUrl = `${baseUrl}/pedido/${order.id}`;
    const items = order.items.map((i) => ({
      id: i.productSlug, title: i.name, quantity: i.quantity, unit_price: i.unitPrice, currency_id: "CLP",
    }));
    if (order.shipping > 0) items.push({ id: "despacho", title: "Despacho", quantity: 1, unit_price: order.shipping, currency_id: "CLP" });
    const expires = new Date(order.createdAt.getTime() + STORE.reservationMinutes * 60_000);

    const pref = await this.api<{ id: string; init_point: string }>("/checkout/preferences", {
      method: "POST",
      // Si la llamada se repite (por ejemplo, un reintento de red), Mercado Pago no crea una preferencia duplicada.
      headers: { "X-Idempotency-Key": `pref-${order.id}` },
      body: JSON.stringify({
        items,
        payer: { name: order.name, email: order.email },
        external_reference: order.id,
        notification_url: `${baseUrl}/api/webhooks/mercadopago`,
        back_urls: { success: orderUrl, failure: orderUrl, pending: orderUrl },
        auto_return: "approved",
        statement_descriptor: "TOSTADURIA BRAVA",
        // La preferencia vence junto con la reserva de stock: no se puede pagar un pedido ya liberado.
        expires: true,
        expiration_date_to: expires.toISOString(),
      }),
    });
    return { url: pref.init_point };
  }

  /**
   * Valida la cabecera x-signature según la documentación de Mercado Pago:
   * HMAC-SHA256 de "id:{data.id};request-id:{x-request-id};ts:{ts};" con la clave secreta del webhook.
   */
  async parseWebhook(req: Request, rawBody: string) {
    const url = new URL(req.url);
    let body: { type?: string; data?: { id?: string | number } } = {};
    try { body = JSON.parse(rawBody || "{}"); } catch { /* algunas notificaciones antiguas no traen cuerpo */ }
    const type = url.searchParams.get("type") ?? url.searchParams.get("topic") ?? body.type;
    const rawId = url.searchParams.get("data.id") ?? (body.data?.id != null ? String(body.data.id) : null);

    const signature = req.headers.get("x-signature") ?? "";
    const parts = Object.fromEntries(signature.split(",").map((p) => p.trim().split("=", 2) as [string, string]));
    if (!this.config.webhookSecret || !parts.ts || !parts.v1) throw new InvalidSignatureError();
    const dataId = rawId && /^[a-z0-9]+$/i.test(rawId) ? rawId.toLowerCase() : rawId;
    const requestId = req.headers.get("x-request-id");
    const manifest = `${dataId ? `id:${dataId};` : ""}${requestId ? `request-id:${requestId};` : ""}ts:${parts.ts};`;
    if (!safeEqualHex(hmacHex(this.config.webhookSecret, manifest), parts.v1)) throw new InvalidSignatureError();

    if (type !== "payment" || !rawId) return null;
    return { paymentId: rawId };
  }

  async getPayment(paymentId: string): Promise<PaymentInfo> {
    if (!/^\d+$/.test(paymentId)) throw new PaymentProviderError("Id de pago no válido");
    const p = await this.api<{ id: number; status: PaymentStatus; external_reference: string | null; transaction_amount: number }>(
      `/v1/payments/${paymentId}`);
    return { id: String(p.id), orderId: p.external_reference ?? "", status: p.status, amount: Math.round(p.transaction_amount) };
  }
}
