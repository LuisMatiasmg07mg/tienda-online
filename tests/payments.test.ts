import { describe, expect, it, vi } from "vitest";
import { hmacHex } from "@/lib/payments/hmac";
import { MercadoPagoProvider } from "@/lib/payments/mercadopago";
import { SimulatedProvider } from "@/lib/payments/simulated";
import { InvalidSignatureError, PaymentProviderError } from "@/lib/payments/types";
import type { Order } from "@/lib/types";

const order: Order = {
  id: "5f0c7a52-9a1e-4a77-9a55-0c6f2f1d2b10", number: 1001, userId: null, email: "camila@example.com", name: "Camila Rojas",
  phone: "+56912345678", delivery: "zona-1", address: "Av. Grecia 1234", notes: "", subtotal: 23980, shipping: 2990, total: 26970,
  status: "pendiente", provider: "mercadopago", checkoutUrl: null, paymentId: null, paymentStatus: null, adminNote: "",
  createdAt: new Date("2026-03-10T15:00:00Z"), paidAt: null,
  items: [{ productSlug: "colombia-huila", name: "Colombia Huila", unitPrice: 11990, quantity: 2 }],
};

const SECRET = "clave-webhook";

function mpWebhook(dataId: string, opts: { secret?: string; type?: string; requestId?: string } = {}) {
  const ts = "1704908010";
  const requestId = opts.requestId ?? "req-123";
  const v1 = hmacHex(opts.secret ?? SECRET, `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`);
  return new Request(`https://tienda.cl/api/webhooks/mercadopago?data.id=${dataId}&type=${opts.type ?? "payment"}`, {
    method: "POST", headers: { "x-signature": `ts=${ts},v1=${v1}`, "x-request-id": requestId },
  });
}

describe("Mercado Pago", () => {
  it("crea la preferencia con los productos, el despacho, la referencia del pedido y el vencimiento", async () => {
    const fetchMock = vi.fn(async () => Response.json({ id: "pref-1", init_point: "https://www.mercadopago.cl/checkout/v1/redirect?pref_id=pref-1" }));
    const mp = new MercadoPagoProvider({ accessToken: "TEST-token", webhookSecret: SECRET, fetch: fetchMock as unknown as typeof fetch });
    const { url } = await mp.createCheckout(order, "https://tienda.cl");
    expect(url).toContain("pref_id=pref-1");

    const [endpoint, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(endpoint).toBe("https://api.mercadopago.com/checkout/preferences");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer TEST-token");
    expect((init.headers as Record<string, string>)["X-Idempotency-Key"]).toBe(`pref-${order.id}`);
    const body = JSON.parse(init.body as string);
    expect(body.items).toEqual([
      { id: "colombia-huila", title: "Colombia Huila", quantity: 2, unit_price: 11990, currency_id: "CLP" },
      { id: "despacho", title: "Despacho", quantity: 1, unit_price: 2990, currency_id: "CLP" },
    ]);
    expect(body.items.reduce((s: number, i: { quantity: number; unit_price: number }) => s + i.quantity * i.unit_price, 0)).toBe(order.total);
    expect(body.external_reference).toBe(order.id);
    expect(body.notification_url).toBe("https://tienda.cl/api/webhooks/mercadopago");
    expect(body.back_urls.success).toBe(`https://tienda.cl/pedido/${order.id}`);
    expect(body.expiration_date_to).toBe("2026-03-10T15:30:00.000Z");
  });

  it("acepta solo notificaciones con la firma correcta", async () => {
    const mp = new MercadoPagoProvider({ accessToken: "t", webhookSecret: SECRET });
    await expect(mp.parseWebhook(mpWebhook("123456"), "")).resolves.toEqual({ paymentId: "123456" });
    await expect(mp.parseWebhook(mpWebhook("123456", { secret: "otra" }), "")).rejects.toBeInstanceOf(InvalidSignatureError);
    const tampered = mpWebhook("123456");
    await expect(mp.parseWebhook(new Request(tampered.url.replace("123456", "999999"), { method: "POST", headers: tampered.headers }), ""))
      .rejects.toBeInstanceOf(InvalidSignatureError);
    await expect(mp.parseWebhook(new Request("https://tienda.cl/api/webhooks/mercadopago?data.id=1&type=payment", { method: "POST" }), ""))
      .rejects.toBeInstanceOf(InvalidSignatureError);
  });

  it("sin clave secreta configurada rechaza todo", async () => {
    const mp = new MercadoPagoProvider({ accessToken: "t", webhookSecret: "" });
    await expect(mp.parseWebhook(mpWebhook("1"), "")).rejects.toBeInstanceOf(InvalidSignatureError);
  });

  it("ignora notificaciones firmadas que no son de pagos", async () => {
    const mp = new MercadoPagoProvider({ accessToken: "t", webhookSecret: SECRET });
    await expect(mp.parseWebhook(mpWebhook("777", { type: "merchant_order" }), "")).resolves.toBeNull();
  });

  it("consulta el pago a la API y usa su monto y referencia", async () => {
    const fetchMock = vi.fn(async () => Response.json({ id: 123, status: "approved", external_reference: order.id, transaction_amount: 26970 }));
    const mp = new MercadoPagoProvider({ accessToken: "t", webhookSecret: SECRET, fetch: fetchMock as unknown as typeof fetch });
    await expect(mp.getPayment("123")).resolves.toEqual({ id: "123", orderId: order.id, status: "approved", amount: 26970 });
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe("https://api.mercadopago.com/v1/payments/123");
    await expect(mp.getPayment("../otra-ruta")).rejects.toBeInstanceOf(PaymentProviderError);
  });

  it("un error de la API se informa para que Mercado Pago reintente", async () => {
    const mp = new MercadoPagoProvider({ accessToken: "t", webhookSecret: SECRET, fetch: (async () => new Response("", { status: 500 })) as unknown as typeof fetch });
    await expect(mp.getPayment("1")).rejects.toBeInstanceOf(PaymentProviderError);
  });
});

describe("pago simulado", () => {
  const sim = new SimulatedProvider("secreto");

  it("los pagos emitidos se verifican y llevan pedido, estado y monto", async () => {
    const id = sim.issuePayment(order.id, "approved", 26970);
    await expect(sim.getPayment(id)).resolves.toEqual({ id, orderId: order.id, status: "approved", amount: 26970 });
  });

  it("no se puede inventar ni modificar un pago", async () => {
    const id = sim.issuePayment(order.id, "rejected", 26970);
    await expect(sim.getPayment(id.replace("rejected", "approved"))).rejects.toBeInstanceOf(InvalidSignatureError);
    await expect(sim.getPayment(id.replace("26970", "1"))).rejects.toBeInstanceOf(InvalidSignatureError);
    await expect(new SimulatedProvider("otra-clave").getPayment(id)).rejects.toBeInstanceOf(InvalidSignatureError);
    await expect(sim.getPayment("cualquier-cosa")).rejects.toBeInstanceOf(PaymentProviderError);
  });
});
